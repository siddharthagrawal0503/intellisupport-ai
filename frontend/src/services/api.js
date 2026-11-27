import axios from "axios";
import { clearToken, getToken } from "./tokenStorage";

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000, // AI replies can take a few seconds
  headers: { "Content-Type": "application/json" },
});

// Attach the JWT to every request.
api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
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

    // A 401 on a normal request means the token is no longer valid → log out everywhere.
    const isLoginRequest = error.config?.url?.includes("/api/auth/login");
    if (status === 401 && !isLoginRequest) {
      clearToken();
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