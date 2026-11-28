import { Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "./components/layout/AppLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";

function ComingSoon({ name }) {
  return <p style={{ color: "var(--text-muted)" }}>{name} page — built in the next step.</p>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<ComingSoon name="Dashboard" />} />
          <Route path="/chat" element={<ComingSoon name="AI Support" />} />
          <Route path="/tickets" element={<ComingSoon name="My Tickets" />} />
          <Route path="/profile" element={<ComingSoon name="My Profile" />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}