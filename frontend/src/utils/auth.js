const AUTH_STORAGE_KEY = "tradewave-auth";

export function getStoredAuth() {
  try {
    const storedAuth = localStorage.getItem(AUTH_STORAGE_KEY);
    return storedAuth ? JSON.parse(storedAuth) : null;
  } catch (error) {
    return null;
  }
}

export function saveAuth(auth) {
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
  window.dispatchEvent(new Event("tradewave-auth-changed"));
}

export function clearAuth() {
  localStorage.removeItem(AUTH_STORAGE_KEY);
  window.dispatchEvent(new Event("tradewave-auth-changed"));
}

export function getAuthToken() {
  return getStoredAuth()?.token || "";
}

// In local development the landing site runs on :3000 and the dashboard on :3001.
// In production (Render) both are served from the same domain under /dashboard/.
const isLocalDev =
  window.location.hostname === "localhost" && window.location.port === "3000";
const DASHBOARD_URL =
  process.env.REACT_APP_DASHBOARD_URL ||
  (isLocalDev ? "http://localhost:3001/dashboard/" : "/dashboard/");

// Sends the logged-in user to the dashboard. The auth data is handed over in the
// URL hash (never sent to a server); the dashboard stores it and clears the hash.
export function goToDashboard(auth = getStoredAuth()) {
  if (!auth?.token) {
    window.location.href = "/login";
    return;
  }
  window.location.href = `${DASHBOARD_URL}#auth=${encodeURIComponent(JSON.stringify(auth))}`;
}
