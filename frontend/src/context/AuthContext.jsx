import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import { fetchCurrentDriver, loginDriver, registerDriver } from "../services/authService";
import { clearToken, getToken, saveToken } from "../services/tokenStorage";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [driver, setDriver] = useState(null);
  // "checking" while we verify a saved token on page load, then "ready".
  const [status, setStatus] = useState(getToken() ? "checking" : "ready");

  // On first load: if a token was saved, ask the backend who it belongs to.
  useEffect(() => {
    if (!getToken()) return;
    fetchCurrentDriver()
      .then(setDriver)
      .catch(() => clearToken())
      .finally(() => setStatus("ready"));
  }, []);

  // The API layer fires this when any request gets a 401.
  useEffect(() => {
    const handleLogout = () => setDriver(null);
    window.addEventListener("auth:logout", handleLogout);
    return () => window.removeEventListener("auth:logout", handleLogout);
  }, []);

  const login = useCallback(async (email, password, rememberMe) => {
    const data = await loginDriver({ email, password, rememberMe });
    saveToken(data.access_token, rememberMe);
    setDriver(data.driver);
    return data.driver;
  }, []);

  const register = useCallback((details) => registerDriver(details), []);

  const logout = useCallback(() => {
    clearToken();
    setDriver(null);
  }, []);

  const value = useMemo(
    () => ({ driver, isAuthenticated: Boolean(driver), status, login, register, logout }),
    [driver, status, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}