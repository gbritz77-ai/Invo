// src/context/AuthContext.tsx
import { createContext, useContext, useEffect, useState } from "react";
import { login as loginRequest } from "../api/client";

export interface AuthContextValue {
  user: {
    username: string;
    role: string;
    token: string;
  } | null;

  token: string | null;
  isAuthenticated: boolean;

  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthContextValue["user"]>(null);
  const [token, setToken] = useState<string | null>(null);

  // Restore from localStorage on first load
  useEffect(() => {
    const storedAuth = localStorage.getItem("auth");
    if (storedAuth) {
      try {
        const parsed = JSON.parse(storedAuth) as {
          username: string;
          role: string;
          token: string;
        };
        setUser(parsed);
        setToken(parsed.token);
        return;
      } catch {
        // ignore parse errors and fall back
      }
    }

    // backwards-compat: if only token exists
    const storedToken = localStorage.getItem("token");
    if (storedToken) {
      setToken(storedToken);
    }
  }, []);

  async function login(username: string, password: string) {
    // Backend: { token, expiresAt, username, role }
    const res = (await loginRequest(username, password)) as {
      token: string;
      expiresAt?: string;
      username?: string;
      role?: string;
    };

    const userPayload = {
      username: res.username ?? username,
      role: res.role ?? "",
      token: res.token,
    };

    setUser(userPayload);
    setToken(res.token);

    // ✅ store both formats so old code (apiFetch) still works
    localStorage.setItem("auth", JSON.stringify(userPayload));
    localStorage.setItem("token", res.token);
  }

  function logout() {
    setUser(null);
    setToken(null);
    localStorage.removeItem("auth");
    localStorage.removeItem("token");
  }

  const value: AuthContextValue = {
    user,
    token,
    isAuthenticated: !!token,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");
  return ctx;
}
