// src/pages/InvoicesPage.tsx
import React, { useEffect, useState, useMemo } from "react";
import { apiFetch } from "../api/client";
import { getCurrentUser } from "../auth";

interface InvoiceLine {
  id: string;
  description: string;
  qty: number;
  unitPrice: number;
  taxRate: number;
  lineTotal: number;
  taxAmount: number;
}

interface InvoiceTaxBreakdown {
  taxRate: number;
  taxableAmount: number;
  taxAmount: number;
  totalWithTax: number;
}

interface Invoice {
  id: string;
  number: string;
  customerId: string;
  invoiceDate: string;
  subtotal: number;
  taxTotal: number;
  grandTotal: number;
  status: string;
  lines: InvoiceLine[];
  taxBreakdown: InvoiceTaxBreakdown[];
}

interface Customer {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  billingAddress?: string;
}

interface InvoiceStatusOption {
  name: string; // "Draft"
  value: number; // 0
}

// Local UI type for editable lines (no Id required)
interface EditableLine {
  id?: string;
  description: string;
  qty: number;
  unitPrice: number;
  taxRate: number;
}

const createEmptyLine = (): EditableLine => ({
  description: "",
  qty: 1,
  unitPrice: 0,
  taxRate: 0,
});

const InvoicesPage: React.FC = () => {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [statuses, setStatuses] = useState<InvoiceStatusOption[]>([]);

  // filter
  const [filterCustomerId, setFilterCustomerId] = useState<string>("");

  // create/edit form state
  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null);
  const [createCustomerId, setCreateCustomerId] = useState<string>("");
  const [invoiceDate, setInvoiceDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );

  // multiple line items
  const [lines, setLines] = useState<EditableLine[]>([createEmptyLine()]);

  const [loadingInvoices, setLoadingInvoices] = useState(true);
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [loadingStatuses, setLoadingStatuses] = useState(true);

  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // 🔐 current user / role
  const currentUser = getCurrentUser();
  const isAdmin = currentUser?.role === "Admin";

  // 🔍 (still available if you ever want saved values)
  const currentEditingInvoice = editingInvoiceId
    ? invoices.find((inv) => inv.id === editingInvoiceId)
    : null;

  // 👁️ Selected invoice for "View" details
  const [viewInvoice, setViewInvoice] = useState<Invoice | null>(null);

  // 💡 Live tax breakdown from current form lines
  const liveTaxBreakdown: InvoiceTaxBreakdown[] = useMemo(() => {
    const byRate = new Map<number, { taxableAmount: number; taxAmount: number }>();

    for (const line of lines) {
      const taxable = line.qty * line.unitPrice;
      if (taxable <= 0) continue;

      const tax = taxable * (line.taxRate / 100);

      if (!byRate.has(line.taxRate)) {
        byRate.set(line.taxRate, { taxableAmount: 0, taxAmount: 0 });
      }

      const agg = byRate.get(line.taxRate)!;
      agg.taxableAmount += taxable;
      agg.taxAmount += tax;
    }

    return Array.from(byRate.entries())
      .map(([rate, agg]) => ({
        taxRate: rate,
        taxableAmount: agg.taxableAmount,
        taxAmount: agg.taxAmount,
        totalWithTax: agg.taxableAmount + agg.taxAmount,
      }))
      .filter((tb) => tb.taxableAmount > 0);
  }, [lines]);

  // ✅ Recomputed summary for the viewed invoice (defensive against backend mistakes)
  const viewComputed = useMemo(() => {
    if (!viewInvoice) return null;

    let subtotal = 0;
    let taxTotal = 0;

    const byRate = new Map<number, { taxableAmount: number; taxAmount: number }>();

    for (const l of viewInvoice.lines || []) {
      const taxable = l.qty * l.unitPrice;
      const tax = taxable * (l.taxRate / 100);

      subtotal += taxable;
      taxTotal += tax;

      const existing =
        byRate.get(l.taxRate) || { taxableAmount: 0, taxAmount: 0 };
      existing.taxableAmount += taxable;
      existing.taxAmount += tax;
      byRate.set(l.taxRate, existing);
    }

    const taxBreakdown: InvoiceTaxBreakdown[] = Array.from(byRate.entries())
      .map(([rate, agg]) => ({
        taxRate: rate,
        taxableAmount: agg.taxableAmount,
        taxAmount: agg.taxAmount,
        totalWithTax: agg.taxableAmount + agg.taxAmount,
      }))
      .filter((tb) => tb.taxableAmount > 0);

    return {
      subtotal,
      taxTotal,
      grandTotal: subtotal + taxTotal,
      taxBreakdown,
    };
  }, [viewInvoice]);

  // Helper to get customer name for view card
  function getCustomerName(customerId: string): string {
    const c = customers.find((x) => x.id === customerId);
    return c ? c.name : customerId;
  }

  // ------- Load customers once -------
  useEffect(() => {
    const loadCustomers = async () => {
      try {
        console.log("📡 GET /api/customers");
        const data = await apiFetch<Customer[]>("/api/customers");
        setCustomers(data);
        if (data.length > 0) {
          setCreateCustomerId(data[0].id);
        }
      } catch (err: any) {
        console.error("❌ Failed to load customers", err);
        setError(err.message || "Failed to load customers");
      } finally {
        setLoadingCustomers(false);
      }
    };

    loadCustomers();
  }, []);

  // ------- Load statuses once -------
  useEffect(() => {
    const loadStatuses = async () => {
      try {
        console.log("📡 GET /api/invoices/statuses");
        const data = await apiFetch<InvoiceStatusOption[]>(
          "/api/invoices/statuses"
        );
        setStatuses(data);
      } catch (err: any) {
        console.error("❌ Failed to load statuses", err);
        setError((prev) => prev ?? err.message ?? "Failed to load statuses");
      } finally {
        setLoadingStatuses(false);
      }
    };

    loadStatuses();
  }, []);

  // ------- Load invoices whenever filter changes -------
  useEffect(() => {
    const loadInvoices = async () => {
      setLoadingInvoices(true);
      setError(null);

      try {
        const path = filterCustomerId
          ? `/api/invoices?customerId=${encodeURIComponent(filterCustomerId)}`
          : "/api/invoices";

        console.log("📡 GET", path);
        const data = await apiFetch<Invoice[]>(path);
        setInvoices(data);
      } catch (err: any) {
        console.error("❌ Failed to load invoices", err);
        setError(err.message || "Failed to load invoices");
      } finally {
        setLoadingInvoices(false);
      }
    };

    loadInvoices();
  }, [filterCustomerId]);

  // ------- Reset form to "create" mode -------
  function resetForm() {
    console.log("🧹 Reset invoice form");
    setEditingInvoiceId(null);
    setInvoiceDate(new Date().toISOString().slice(0, 10));
    if (customers.length > 0) {
      setCreateCustomerId(customers[0].id);
    }
    setLines([createEmptyLine()]);
    setFormError(null);
  }

  // ------- Populate form for editing -------
  function startEdit(invoice: Invoice) {
    console.log("✏️ Start edit invoice", invoice);
    setEditingInvoiceId(invoice.id);
    setCreateCustomerId(invoice.customerId);
    setInvoiceDate(new Date(invoice.invoiceDate).toISOString().slice(0, 10));

    // map all lines
    if (invoice.lines && invoice.lines.length > 0) {
      const mappedLines: EditableLine[] = invoice.lines.map((l) => ({
        id: l.id,
        description: l.description,
        qty: l.qty,
        unitPrice: l.unitPrice,
        taxRate: l.taxRate,
      }));
      setLines(mappedLines);
    } else {
      setLines([createEmptyLine()]);
    }

    setFormError(null);
  }

  // 👁️ View invoice details
  function handleViewInvoice(invoice: Invoice) {
    console.log("👁️ View invoice", invoice);
    setViewInvoice(invoice);
  }

  // ------- Line item helpers -------
  function updateLine(
    index: number,
    field: keyof EditableLine,
    value: string | number
  ) {
    setLines((prev) =>
      prev.map((line, i) =>
        i === index
          ? {
              ...line,
              [field]:
                field === "description"
                  ? String(value)
                  : Number(value), // qty, unitPrice, taxRate
            }
          : line
      )
    );
  }

  function addLine() {
    setLines((prev) => [...prev, createEmptyLine()]);
  }

  function removeLine(index: number) {
    setLines((prev) => {
      if (prev.length === 1) return prev; // always keep at least one
      return prev.filter((_, i) => i !== index);
    });
  }

  // ------- Create or update invoice -------
  async function handleSubmitInvoice(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!createCustomerId) {
      setFormError("Please select a customer.");
      return;
    }

    // Basic validation for lines
    const cleanedLines = lines.filter(
      (l) => l.description.trim() !== "" && l.qty > 0
    );
    if (cleanedLines.length === 0) {
      setFormError(
        "Please add at least one line with description and quantity > 0."
      );
      return;
    }

    setSaving(true);
    try {
      const isoDate = new Date(invoiceDate + "T00:00:00").toISOString();

      const payload = {
        customerId: createCustomerId,
        invoiceDate: isoDate,
        lines: cleanedLines.map((l) => ({
          description: l.description,
          qty: l.qty,
          unitPrice: l.unitPrice,
          taxRate: l.taxRate,
        })),
      };

      if (editingInvoiceId) {
        // UPDATE existing invoice
        const url = `/api/invoices/${encodeURIComponent(editingInvoiceId)}`;
        console.log("🔧 PUT", url, "payload:", payload);

        const updated = await apiFetch<Invoice>(url, {
          method: "PUT",
          body: JSON.stringify(payload),
        });

        setInvoices((prev) =>
          prev.map((inv) => (inv.id === updated.id ? updated : inv))
        );

        resetForm();
      } else {
        // CREATE new invoice
        console.log("🆕 POST /api/invoices payload:", payload);

        const newInvoice = await apiFetch<Invoice>("/api/invoices", {
          method: "POST",
          body: JSON.stringify(payload),
        });

        setInvoices((prev) => {
          if (filterCustomerId && newInvoice.customerId !== filterCustomerId) {
            return prev;
          }
          return [...prev, newInvoice];
        });

        resetForm();
      }
    } catch (err: any) {
      console.error("❌ Failed to save invoice", err);
      setFormError(err.message || "Failed to save invoice");
    } finally {
      setSaving(false);
    }
  }

  // ------- Change status only -------
  async function handleStatusChange(invoiceId: string, newStatus: string) {
    try {
      const url = `/api/invoices/${encodeURIComponent(invoiceId)}/status`;
      console.log("🔧 POST", url, "payload:", newStatus);

      await apiFetch<void>(url, {
        method: "POST",
        body: JSON.stringify(newStatus),
      });

      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === invoiceId ? { ...inv, status: newStatus } : inv
        )
      );
    } catch (err: any) {
      console.error("❌ Failed to update status", err);
      alert(err.message || "Failed to update status");
    }
  }

  // ------- Delete invoice (Admin only, plus API guard) -------
  async function handleDeleteInvoice(id: string) {
    if (!isAdmin) {
      alert("Only Admin users can delete invoices.");
      return;
    }

    if (!window.confirm("Are you sure you want to delete this invoice?")) {
      return;
    }

    try {
      await apiFetch<void>(`/api/invoices/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });

      setInvoices((prev) => prev.filter((inv) => inv.id !== id));
    } catch (err: any) {
      console.error(err);
      alert(err.message || "Failed to delete invoice");
    }
  }

  if (loadingCustomers && loadingInvoices && loadingStatuses) {
    return <div className="app-main">Loading...</div>;
  }

  return (
    <div className="app-main">
      <div className="page-centered">
        {/* Page header */}
        <div className="page-header">
          <div>
            <h2 className="page-header__title">Invoices</h2>
            <p className="page-header__subtitle">
              Create, update and track invoices for your customers.
            </p>
          </div>

          {currentUser && (
            <div className="badge-role badge-role--admin">
              {currentUser.username} ({currentUser.role})
            </div>
          )}
        </div>

        {/* Create / Edit invoice form */}
        <div className="card m-b-16">
          <h3 className="card__title">
            {editingInvoiceId ? "Edit Invoice" : "Create Invoice"}
          </h3>

          <form className="form" onSubmit={handleSubmitInvoice}>
            {/* Customer + Date */}
            <div className="form-row">
              <div className="form-field">
                <label className="form-field__label">
                  Customer*
                  <select
                    value={createCustomerId}
                    onChange={(e) => setCreateCustomerId(e.target.value)}
                    className="select"
                    disabled={loadingCustomers || customers.length === 0}
                  >
                    {customers.length === 0 ? (
                      <option value="">No customers available</option>
                    ) : (
                      customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))
                    )}
                  </select>
                </label>
              </div>

              <div className="form-field" style={{ maxWidth: 220 }}>
                <label className="form-field__label">
                  Invoice Date
                  <input
                    type="date"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                    className="input"
                  />
                </label>
              </div>
            </div>

            {/* Line items */}
            <div className="m-b-8">
              <h4 className="card__subtitle">Line items</h4>
            </div>

            <div className="table-wrapper m-b-8">
              <table className="table">
                <thead>
                  <tr>
                    <th>Description*</th>
                    <th style={{ textAlign: "right", width: 200 }}>Qty*</th>
                    <th style={{ textAlign: "right", width: 120 }}>
                      Unit Price*
                    </th>
                    <th style={{ textAlign: "right", width: 120 }}>Tax Rate</th>
                    <th style={{ width: 60 }}>&nbsp;</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line, idx) => (
                    <tr key={idx}>
                      <td>
                        <input
                          type="text"
                          value={line.description}
                          onChange={(e) =>
                            updateLine(idx, "description", e.target.value)
                          }
                          className="input"
                          required
                        />
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={line.qty}
                          onChange={(e) =>
                            updateLine(idx, "qty", Number(e.target.value))
                          }
                          className="input"
                        />
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <input
                          type="number"
                          min={0}
                          step={0.01}
                          value={line.unitPrice}
                          onChange={(e) =>
                            updateLine(
                              idx,
                              "unitPrice",
                              Number(e.target.value)
                            )
                          }
                          className="input"
                        />
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <input
                          type="number"
                          step={0.01}
                          value={line.taxRate}
                          onChange={(e) =>
                            updateLine(idx, "taxRate", Number(e.target.value))
                          }
                          className="input"
                        />
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <button
                          type="button"
                          className="btn btn--ghost"
                          onClick={() => removeLine(idx)}
                          disabled={lines.length === 1}
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 🔎 Live Tax breakdown from current form */}
            {liveTaxBreakdown.length > 0 && (
              <div className="card card--compact m-b-16">
                <h4 className="card__subtitle">Tax breakdown</h4>
                <div className="table-wrapper">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Tax rate</th>
                        <th style={{ textAlign: "right" }}>Taxable amount</th>
                        <th style={{ textAlign: "right" }}>Tax amount</th>
                        <th style={{ textAlign: "right" }}>Total with tax</th>
                      </tr>
                    </thead>
                    <tbody>
                      {liveTaxBreakdown.map((tb, i) => (
                        <tr key={i}>
                          <td>{tb.taxRate.toFixed(2)}%</td>
                          <td style={{ textAlign: "right" }}>
                            {tb.taxableAmount.toFixed(2)}
                          </td>
                          <td style={{ textAlign: "right" }}>
                            {tb.taxAmount.toFixed(2)}
                          </td>
                          <td style={{ textAlign: "right" }}>
                            {tb.totalWithTax.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="form-actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={addLine}
              >
                + Add line
              </button>
            </div>

            {formError && <div className="error-message">{formError}</div>}

            <div className="form-actions">
              <button
                type="submit"
                className="btn btn--primary"
                disabled={saving || customers.length === 0}
              >
                {saving
                  ? editingInvoiceId
                    ? "Updating..."
                    : "Saving..."
                  : editingInvoiceId
                  ? "Update Invoice"
                  : "Create Invoice"}
              </button>

              {editingInvoiceId && (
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

        {/* Filter + list */}
        {error && <div className="error-message m-b-8">{error}</div>}

        <div className="toolbar">
          <div className="toolbar__group">
            <span className="toolbar__label">Filter by customer:</span>
            <select
              value={filterCustomerId}
              onChange={(e) => setFilterCustomerId(e.target.value)}
              className="select"
            >
              <option value="">All customers</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loadingInvoices ? (
          <div className="text-soft">Loading invoices...</div>
        ) : invoices.length === 0 ? (
          <div className="text-soft">No invoices yet.</div>
        ) : (
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>Number</th>
                  <th>Date</th>
                  <th style={{ textAlign: "right" }}>Total</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td>{inv.number}</td>
                    <td>{new Date(inv.invoiceDate).toLocaleDateString()}</td>
                    <td style={{ textAlign: "right" }}>
                      {inv.grandTotal.toFixed(2)}
                    </td>
                    <td>
                      {loadingStatuses ? (
                        inv.status
                      ) : (
                        <select
                          className="select"
                          value={inv.status}
                          onChange={(e) =>
                            handleStatusChange(inv.id, e.target.value)
                          }
                        >
                          {statuses.map((s) => (
                            <option key={s.value} value={s.name}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 8 }}>
                        {/* New View button */}
                        <button
                          type="button"
                          className="btn btn--ghost"
                          onClick={() => handleViewInvoice(inv)}
                        >
                          View
                        </button>
                        <button
                          type="button"
                          className="btn btn--secondary"
                          onClick={() => startEdit(inv)}
                          disabled={inv.status !== "Draft"}
                        >
                          Edit
                        </button>
                        {/* 🔒 Delete only for Admin */}
                        {isAdmin && (
                          <button
                            type="button"
                            className="btn btn--danger"
                            onClick={() => handleDeleteInvoice(inv.id)}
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

        {/* 👁️ Invoice details view */}
        {viewInvoice && viewComputed && (
          <div className="card m-b-16" style={{ marginTop: 16 }}>
            <div
              className="card__header"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <h3 className="card__title">
                Invoice details: {viewInvoice.number}
              </h3>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setViewInvoice(null)}
              >
                Close
              </button>
            </div>

            <div className="m-b-8">
              <p>
                <strong>Customer:</strong>{" "}
                {getCustomerName(viewInvoice.customerId)}
              </p>
              <p>
                <strong>Date:</strong>{" "}
                {new Date(viewInvoice.invoiceDate).toLocaleDateString()}
              </p>
              <p>
                <strong>Status:</strong> {viewInvoice.status}
              </p>
              <p>
                <strong>Subtotal:</strong> {viewComputed.subtotal.toFixed(2)}
              </p>
              <p>
                <strong>Tax Total:</strong> {viewComputed.taxTotal.toFixed(2)}
              </p>
              <p>
                <strong>Grand Total:</strong> {viewComputed.grandTotal.toFixed(2)}
              </p>
            </div>

            {/* Lines for the viewed invoice */}
            {viewInvoice.lines && viewInvoice.lines.length > 0 && (
              <div className="m-b-8">
                <h4 className="card__subtitle">Line items</h4>
                <div className="table-wrapper">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Description</th>
                        <th style={{ textAlign: "right" }}>Qty</th>
                        <th style={{ textAlign: "right" }}>Unit Price</th>
                        <th style={{ textAlign: "right" }}>Tax Rate</th>
                        <th style={{ textAlign: "right" }}>Line Total</th>
                        <th style={{ textAlign: "right" }}>Tax Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {viewInvoice.lines.map((l) => {
                        const taxable = l.qty * l.unitPrice;
                        const tax = taxable * (l.taxRate / 100);
                        return (
                          <tr key={l.id}>
                            <td>{l.description}</td>
                            <td style={{ textAlign: "right" }}>{l.qty}</td>
                            <td style={{ textAlign: "right" }}>
                              {l.unitPrice.toFixed(2)}
                            </td>
                            <td style={{ textAlign: "right" }}>
                              {l.taxRate.toFixed(2)}%
                            </td>
                            <td style={{ textAlign: "right" }}>
                              {taxable.toFixed(2)}
                            </td>
                            <td style={{ textAlign: "right" }}>
                              {tax.toFixed(2)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Tax breakdown for the viewed invoice */}
            {viewComputed.taxBreakdown && viewComputed.taxBreakdown.length > 0 && (
              <div className="card card--compact">
                <h4 className="card__subtitle">Tax breakdown</h4>
                <div className="table-wrapper">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Tax rate</th>
                        <th style={{ textAlign: "right" }}>Taxable amount</th>
                        <th style={{ textAlign: "right" }}>Tax amount</th>
                        <th style={{ textAlign: "right" }}>Total with tax</th>
                      </tr>
                    </thead>
                    <tbody>
                      {viewComputed.taxBreakdown.map((tb, i) => (
                        <tr key={i}>
                          <td>{tb.taxRate.toFixed(2)}%</td>
                          <td style={{ textAlign: "right" }}>
                            {tb.taxableAmount.toFixed(2)}
                          </td>
                          <td style={{ textAlign: "right" }}>
                            {tb.taxAmount.toFixed(2)}
                          </td>
                          <td style={{ textAlign: "right" }}>
                            {tb.totalWithTax.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default InvoicesPage;
