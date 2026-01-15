const API_BASE = import.meta.env.VITE_API_BASE;

function getToken() {
  return localStorage.getItem("token");
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
  auth: boolean = true
): Promise<T> {
  // Use a simple string map for headers
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined)
  };

  if (auth) {
    const token = getToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  if (!res.ok) {
    const error = await res.text();
    throw new Error(`HTTP ${res.status}: ${error}`);
  }

  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export function login(username: string, password: string) {
  return apiFetch<{ token: string; expiresAt: string }>(
    "/api/auth/login",
    {
      method: "POST",
      body: JSON.stringify({ username, password })
    },
    false
  );
}
