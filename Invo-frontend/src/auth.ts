// src/auth.ts
export interface CurrentUser {
  username: string;
  role: string | null;
}

export function getCurrentUser(): CurrentUser | null {
  const token = localStorage.getItem("token");
  if (!token) return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;

  try {
    const payloadBase64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = JSON.parse(atob(payloadBase64));

    const username =
      json["name"] ??
      json["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name"] ??
      json["sub"] ??
      "";

    const role =
      json["role"] ??
      json["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"] ??
      null;

    if (!username) return null;

    return { username, role };
  } catch (e) {
    console.error("Failed to decode JWT", e);
    return null;
  }
}
