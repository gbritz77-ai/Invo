// src/pages/CustomersPage.tsx
import React, { useEffect, useMemo, useState } from "react";
import { apiFetch } from "../api/client";
import { getCurrentUser } from "../auth";

interface Customer {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  billingAddress?: string;
}

type SortBy = "name" | "email";
type SortDir = "asc" | "desc";
type EmailFilter = "all" | "withEmail" | "withoutEmail";

const CustomersPage: React.FC = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // create / edit form state
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(
    null
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // search / sort / filter state
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortBy>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [emailFilter, setEmailFilter] = useState<EmailFilter>("all");

  // 🔐 current user / role
  const currentUser = getCurrentUser();
  const isAdmin = currentUser?.role === "Admin";

  // ------------------------------------------
  // Basic email validation helper
  // ------------------------------------------
  function isValidEmail(value: string): boolean {
    // Simple but solid format check
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  // ------------------------------------------
  // Load customers once
  // ------------------------------------------
  useEffect(() => {
    const loadCustomers = async () => {
      setLoading(true);
      setError(null);

      try {
        const data = await apiFetch<Customer[]>("/api/customers");
        setCustomers(data);
      } catch (err: any) {
        console.error(err);
        setError(err.message || "Failed to load customers");
      } finally {
        setLoading(false);
      }
    };

    loadCustomers();
  }, []);

  // ------------------------------------------
  // Derived list: search + filter + sort
  // ------------------------------------------
  const filteredSortedCustomers = useMemo(() => {
    let list = [...customers];

    // 🔎 Search (name / email / phone)
    const term = search.trim().toLowerCase();
    if (term) {
      list = list.filter((c) => {
        const nameMatch = c.name?.toLowerCase().includes(term);
        const emailMatch = c.email?.toLowerCase().includes(term);
        const phoneMatch = c.phone?.toLowerCase().includes(term);
        return Boolean(nameMatch || emailMatch || phoneMatch);
      });
    }

    // 📧 Filter by email presence
    if (emailFilter === "withEmail") {
      list = list.filter((c) => c.email && c.email.trim() !== "");
    } else if (emailFilter === "withoutEmail") {
      list = list.filter((c) => !c.email || c.email.trim() === "");
    }

    // 🔁 Sort
    list.sort((a, b) => {
      let aVal = "";
      let bVal = "";

      if (sortBy === "name") {
        aVal = (a.name || "").toLowerCase();
        bVal = (b.name || "").toLowerCase();
      } else if (sortBy === "email") {
        aVal = (a.email || "").toLowerCase();
        bVal = (b.email || "").toLowerCase();
      }

      if (aVal < bVal) return sortDir === "asc" ? -1 : 1;
      if (aVal > bVal) return sortDir === "asc" ? 1 : -1;
      return 0;
    });

    return list;
  }, [customers, search, sortBy, sortDir, emailFilter]);

  // ------------------------------------------
  // Form helpers
  // ------------------------------------------
  function resetForm() {
    setEditingCustomerId(null);
    setName("");
    setEmail("");
    setPhone("");
    setBillingAddress("");
    setFormError(null);
  }

  function startEdit(customer: Customer) {
    setEditingCustomerId(customer.id);
    setName(customer.name || "");
    setEmail(customer.email || "");
    setPhone(customer.phone || "");
    setBillingAddress(customer.billingAddress || "");
    setFormError(null);
  }

  // ------------------------------------------
  // Create / Update customer
  // ------------------------------------------
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError("Name is required.");
      return;
    }

    const trimmedEmail = email.trim();
    if (trimmedEmail && !isValidEmail(trimmedEmail)) {
      setFormError("Please enter a valid email address.");
      return;
    }

    setSaving(true);

    // base payload for both create & update
    const basePayload = {
      name: name.trim(),
      email: trimmedEmail || null,
      phone: phone.trim() || null,
      billingAddress: billingAddress.trim() || null,
    };

    try {
      if (editingCustomerId) {
        // 🔧 UPDATE existing customer
        const payload = {
          id: editingCustomerId,
          ...basePayload,
        };

        const url = `/api/customers/${encodeURIComponent(editingCustomerId)}`;
        console.log("🔧 PUT", url, "payload:", payload);

        const updated = await apiFetch<Customer | undefined>(url, {
          method: "PUT",
          body: JSON.stringify(payload),
        });

        setCustomers((prev) =>
          prev.map((c) => {
            if (c.id !== editingCustomerId) return c;

            if (updated) return updated;

            const fallback: Customer = {
              ...c,
              name: basePayload.name,
              email: basePayload.email || undefined,
              phone: basePayload.phone || undefined,
              billingAddress: basePayload.billingAddress || undefined,
            };

            return fallback;
          })
        );
      } else {
        // 🆕 CREATE new customer
        const url = "/api/customers";
        console.log("🆕 POST", url, "payload:", basePayload);

        const created = await apiFetch<Customer>(url, {
          method: "POST",
          body: JSON.stringify(basePayload),
        });

        setCustomers((prev) => [...prev, created]);
      }

      resetForm();
    } catch (err: any) {
      console.error("❌ Failed to save customer", err);

      // 🔍 Try to detect 409 Conflict (duplicate email) from backend
      const status = err?.status ?? err?.response?.status;

      if (status === 409) {
        // Try to extract a friendly server message if available
        const serverMessage =
          err?.data?.message ??
          err?.response?.data?.message ??
          err?.message;

        setFormError(
          serverMessage || "A customer with this email already exists."
        );
      } else {
        // Fallback for all other errors
        setFormError(err?.message || "Failed to save customer");
      }
    } finally {
      setSaving(false);
    }
  }

  // ------------------------------------------
  // Delete customer (Admin only)
  // ------------------------------------------
  async function handleDelete(id: string) {
    if (!isAdmin) {
      alert("Only Admin users can delete customers.");
      return;
    }

    if (!window.confirm("Are you sure you want to delete this customer?")) {
      return;
    }

    try {
      await apiFetch<void>(`/api/customers/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });

      setCustomers((prev) => prev.filter((c) => c.id !== id));
    } catch (err: any) {
      console.error(err);
      alert(err.message || "Failed to delete customer");
    }
  }

  // ------------------------------------------
  // Render
  // ------------------------------------------
  if (loading && customers.length === 0) {
    return <div className="app-main">Loading customers...</div>;
  }

  return (
    <div>
      {/* Page header */}
      <div className="page-header">
        <div>
          <h2 className="page-header__title">Customers</h2>
          <p className="page-header__subtitle">
            Manage customer details and contact information.
          </p>
        </div>

        {currentUser && (
          <div
            className={
              "badge-role " +
              (isAdmin ? "badge-role--admin" : "badge-role--staff")
            }
          >
            {currentUser.username} ({currentUser.role})
          </div>
        )}
      </div>

      {/* Create / Edit form */}
      <div className="card m-b-16">
        <h3 className="card__title">
          {editingCustomerId ? "Edit Customer" : "Create Customer"}
        </h3>

        <form className="form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label className="form-field__label">
              Name*
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input"
                required
              />
            </label>
          </div>

          <div className="form-row">
            <div className="form-field">
              <label className="form-field__label">
                Email
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`input ${
                    email.trim() &&
                    !isValidEmail(email.trim())
                      ? "input--invalid"
                      : ""
                  }`}
                />
              </label>
            </div>

            <div className="form-field">
              <label className="form-field__label">
                Phone
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="input"
                />
              </label>
            </div>
          </div>

          <div className="form-field">
            <label className="form-field__label">
              Billing Address
              <textarea
                value={billingAddress}
                onChange={(e) => setBillingAddress(e.target.value)}
                className="textarea"
              />
            </label>
          </div>

          {formError && <div className="error-message">{formError}</div>}

          <div className="form-actions">
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving
                ? editingCustomerId
                  ? "Updating..."
                  : "Saving..."
                : editingCustomerId
                ? "Update Customer"
                : "Create Customer"}
            </button>

            {editingCustomerId && (
              <button
                type="button"
                className="btn btn--ghost"
                onClick={resetForm}
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Search / sort / filter toolbar */}
      <div className="toolbar">
        {/* Search */}
        <div className="toolbar__group" style={{ minWidth: 260 }}>
          <span className="toolbar__label">
            Search (name, email, phone):
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input"
            placeholder="Type to search..."
          />
        </div>

        {/* Sort */}
        <div className="toolbar__group">
          <span className="toolbar__label">Sort by:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortBy)}
            className="select"
          >
            <option value="name">Name</option>
            <option value="email">Email</option>
          </select>

          <select
            value={sortDir}
            onChange={(e) => setSortDir(e.target.value as SortDir)}
            className="select"
          >
            <option value="asc">Asc</option>
            <option value="desc">Desc</option>
          </select>
        </div>

        {/* Filter by email */}
        <div className="toolbar__group">
          <span className="toolbar__label">Email filter:</span>
          <select
            value={emailFilter}
            onChange={(e) => setEmailFilter(e.target.value as EmailFilter)}
            className="select"
          >
            <option value="all">All</option>
            <option value="withEmail">With email</option>
            <option value="withoutEmail">Without email</option>
          </select>
        </div>
      </div>

      {/* Error */}
      {error && <div className="error-message m-b-8">{error}</div>}

      {/* List */}
      {filteredSortedCustomers.length === 0 ? (
        <div className="text-soft">No customers found.</div>
      ) : (
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Billing Address</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredSortedCustomers.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td>
                    {c.email || (
                      <span className="table__cell-muted">—</span>
                    )}
                  </td>
                  <td>
                    {c.phone || (
                      <span className="table__cell-muted">—</span>
                    )}
                  </td>
                  <td>
                    {c.billingAddress || (
                      <span className="table__cell-muted">—</span>
                    )}
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn--secondary"
                        onClick={() => startEdit(c)}
                      >
                        Edit
                      </button>

                      {/* 🔒 Delete visible only for Admin */}
                      {isAdmin && (
                        <button
                          type="button"
                          className="btn btn--danger"
                          onClick={() => handleDelete(c.id)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default CustomersPage;
