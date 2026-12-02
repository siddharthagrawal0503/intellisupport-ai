import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchCurrentDriver, loginDriver, logoutDriver, registerDriver } from "../services/authService";
import { AuthContext } from "./auth-context";

export function AuthProvider({ children }) {
  const [driver, setDriver] = useState(null);
  // "checking" while we ask the backend whether the session cookie is still valid, then "ready".
  const [status, setStatus] = useState("checking");

  // On first load: JavaScript can't see the httpOnly cookie, so ask the backend who is signed in.
  useEffect(() => {
    let ignore = false;
    fetchCurrentDriver()
      .then((data) => { if (!ignore) setDriver(data); })
      .catch(() => {}) // 401 = not signed in, which is fine
      .finally(() => { if (!ignore) setStatus("ready"); });
    return () => { ignore = true; };
  }, []);

  // The API layer fires this when any request gets a 401.
  useEffect(() => {
    const handleLogout = () => setDriver(null);
    window.addEventListener("auth:logout", handleLogout);
    return () => window.removeEventListener("auth:logout", handleLogout);
  }, []);

  const login = useCallback(async (email, password, rememberMe) => {
    const data = await loginDriver({ email, password, rememberMe });
    setDriver(data.driver);
    return data.driver;
  }, []);

  const register = useCallback((details) => registerDriver(details), []);

  const logout = useCallback(() => {
    setDriver(null);
    // Fire and forget: the UI logs out at once even if this request fails.
    logoutDriver().catch(() => {});
  }, []);

  const value = useMemo(
    () => ({ driver, isAuthenticated: Boolean(driver), status, login, register, logout }),
    [driver, status, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
