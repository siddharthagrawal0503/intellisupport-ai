import axios from "axios";

// Empty = same origin: in development Vite proxies /api to the backend (see vite.config.js).
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000, // AI replies can take a few seconds
  headers: { "Content-Type": "application/json" },
  // The login token lives in an httpOnly cookie that JavaScript can't read.
  // This tells the browser to send it, even if the API is on another origin.
  withCredentials: true,
});

// Turn every failure into an Error with a friendly .message, plus .status and .fieldErrors.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status ?? 0;
    const data = error.response?.data;
    const serverMessage = typeof data?.detail === "string" ? data.detail : null;

    let message;
    if (!error.response) {
      message = error.code === "ECONNABORTED"
        ? "The request took too long. Please try again."
        : "Can't reach the server. Check that the backend is running and your connection is working.";
    } else if (status === 401) {
      message = serverMessage || "Your session has expired. Please sign in again.";
    } else if (status === 404) {
      message = serverMessage || "We couldn't find what you were looking for.";
    } else if (status === 422) {
      message = serverMessage || "Some of the information entered isn't valid.";
    } else if (status >= 500) {
      message = serverMessage || "Something went wrong on our side. Please try again.";
    } else {
      message = serverMessage || "Something went wrong. Please try again.";
    }

    // A 401 on a normal request means the session cookie is missing or expired → log out everywhere.
    const isLoginRequest = error.config?.url?.includes("/api/auth/login");
    if (status === 401 && !isLoginRequest) {
      window.dispatchEvent(new Event("auth:logout"));
    }

    const friendly = new Error(message);
    friendly.status = status;
    friendly.fieldErrors = Object.fromEntries(
      (data?.errors || []).filter((e) => e.field).map((e) => [e.field, e.message])
    );
    return Promise.reject(friendly);
  }
);

export default api;