// src/pages/LoginPage.tsx
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("admin1");
  const [password, setPassword] = useState("P@ssword123");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await login(username, password);
      navigate("/invoices");
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Login failed");
    }
  }

  const hasError = !!error;

  return (
    <div className="login-page">
      <div className="login-card">
        {/* Badge / mini brand */}
        <div className="login-card__badge">
          <span className="login-card__badge-dot" />
          INVO CONSOLE
        </div>

        {/* Heading */}
        <h2 className="login-card__title">Sign in</h2>
        <p className="login-card__subtitle">
          Use your Admin or Staff account to access invoices and customers.
        </p>

        {/* Form */}
        <form className="form" onSubmit={handleSubmit}>
          {/* Username */}
          <div className="form-field">
            <label className="form-field__label" htmlFor="username">
              Username
            </label>
            <input
              id="username"
              type="text"
              className={`input ${hasError ? "input--error" : ""}`}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              placeholder="e.g. admin1"
            />
          </div>

          {/* Password */}
          <div className="form-field">
            <label className="form-field__label" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              type="password"
              className={`input ${hasError ? "input--error" : ""}`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="Your password"
            />
          </div>

          {/* Error */}
          {error && (
            <div className="error-message">
              <strong>Login failed:</strong> {error}
            </div>
          )}

          {/* Actions */}
          <div className="form-actions">
            <button type="submit" className="btn btn--primary">
              Sign in
            </button>
          </div>
        </form>

        {/* Optional little hint at the bottom */}
        <div className="m-t-8 text-soft" style={{ fontSize: 11 }}>
          Demo: <strong>admin1</strong> / <strong>P@ssword123</strong>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
