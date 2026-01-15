// src/Layout.tsx
import React from "react";
import { Outlet, Link, useNavigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext";

const Layout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    // clear auth state
    logout();
    // send user back to login screen
    navigate("/login");
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <div className="app-header__title">Invo Console</div>
          <div className="app-header__subtitle">
            Lightweight invoicing & customer management
          </div>
        </div>

        <div className="app-header__user">
          <Link to="/customers" className="nav-link">
            Customers
          </Link>
          {" | "}
          <Link to="/invoices" className="nav-link">
            Invoices
          </Link>
          {" | "}
          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="btn btn--ghost"
              style={{ marginLeft: 8 }}
            >
              Logout
            </button>
          ) : (
            <Link to="/login" className="nav-link">
              Login
            </Link>
          )}
        </div>
      </header>

      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
};

export default Layout;
