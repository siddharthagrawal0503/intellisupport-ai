import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import AuthLayout from "../components/AuthLayout";
import PasswordInput from "../components/PasswordInput";
import { useAuth } from "../hooks/useAuth";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Public demo account for the live site (set at build time, e.g. on Vercel). Hidden when not set.
const DEMO = {
  email: import.meta.env.VITE_DEMO_EMAIL,
  password: import.meta.env.VITE_DEMO_PASSWORD,
};
const HAS_DEMO = Boolean(DEMO.email && DEMO.password);

function validate({ email, password }) {
  const errors = {};
  if (!email.trim()) errors.email = "Enter your email address";
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = "Enter a valid email address";
  if (!password) errors.password = "Enter your password";
  return errors;
}

export default function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: "", password: "", rememberMe: false });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const justRegistered = location.state?.registered;
  const redirectTo = location.state?.from || "/dashboard";

  if (isAuthenticated) return <Navigate to={redirectTo} replace />;

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined })); // clear that field's error as they type
    setApiError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    setApiError("");
    try {
      await login(form.email.trim(), form.password, form.rememberMe);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setApiError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your driver support portal.">
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {justRegistered && !apiError && (
          <div className="alert alert-success" role="status">
            <CheckCircle2 size={18} /> Account created. Sign in to continue.
          </div>
        )}
        {apiError && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={18} /> {apiError}
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor="email">Email address</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            className={`input ${errors.email ? "has-error" : ""}`}
            value={form.email}
            onChange={(e) => update("email", e.target.value)}
          />
          {errors.email && <span className="field-error">{errors.email}</span>}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="password">Password</label>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            hasError={Boolean(errors.password)}
            value={form.password}
            onChange={(e) => update("password", e.target.value)}
          />
          {errors.password && <span className="field-error">{errors.password}</span>}
        </div>

        <div className="auth-row">
          <label className="auth-checkbox">
            <input
              type="checkbox"
              checked={form.rememberMe}
              onChange={(e) => update("rememberMe", e.target.checked)}
            />
            Remember me for 7 days
          </label>
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? <><span className="spinner" /> Signing in…</> : "Sign in"}
        </button>

        {HAS_DEMO && (
          <button
            type="button"
            className="btn btn-secondary btn-block"
            disabled={submitting}
            onClick={() => {
              setForm((f) => ({ ...f, email: DEMO.email, password: DEMO.password }));
              setErrors({});
              setApiError("");
            }}
          >
            Fill in the demo account
          </button>
        )}
      </form>

      <p className="auth-switch">
        New to IntelliSupport? <Link to="/register">Create an account</Link>
      </p>
    </AuthLayout>
  );
}