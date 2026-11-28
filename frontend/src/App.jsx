import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import { useAuth } from "./hooks/useAuth";

function TempPage({ title }) {
  const { driver, logout } = useAuth();
  return (
    <div style={{ padding: 40 }}>
      <h1>{title}</h1>
      {driver && (
        <p style={{ marginTop: 8 }}>
          Signed in as {driver.full_name} · <button onClick={logout}>Log out</button>
        </p>
      )}
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<TempPage title="Dashboard" />} />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}