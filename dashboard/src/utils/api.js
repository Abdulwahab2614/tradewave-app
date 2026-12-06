import axios from "axios";

const AUTH_STORAGE_KEY = "tradewave-auth"; // same key the landing site uses
const API_BASE_URL = process.env.REACT_APP_API_URL || "";

// Local dev: landing site on :3000, dashboard on :3001. Production: same domain.
const isLocalDev =
  window.location.hostname === "localhost" && window.location.port === "3001";
const FRONTEND_URL = (
  process.env.REACT_APP_FRONTEND_URL || (isLocalDev ? "http://localhost:3000" : "")
).replace(/\/$/, "");

export function apiUrl(path) {
  return `${API_BASE_URL}${path}`;
}

// 1) Pick up the login handed over by the landing site (#auth=...), store it, clean the URL.
(function captureAuthFromHash() {
  try {
    const raw = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("auth");
    if (!raw) return;
    const auth = JSON.parse(raw);
    if (auth && auth.token) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
    }
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  } catch (error) {
    /* ignore malformed hash */
  }
})();

export function getStoredAuth() {
  try {
    const stored = localStorage.getItem(AUTH_STORAGE_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch (error) {
    return null;
  }
}

export const getAuthToken = () => getStoredAuth()?.token || "";

export function logout() {
  localStorage.removeItem(AUTH_STORAGE_KEY);
  window.location.href = `${FRONTEND_URL}/login`;
}

// 2) Not logged in -> back to the login page.
if (!getAuthToken()) {
  window.location.replace(`${FRONTEND_URL}/login`);
}

// 3) Every axios request carries the token; an expired/invalid token logs the user out.
axios.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

axios.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) logout();
    return Promise.reject(error);
  }
);
