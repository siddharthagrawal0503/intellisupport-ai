import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import AuthLayout from "../components/AuthLayout";
import PasswordInput from "../components/PasswordInput";
import { useAuth } from "../hooks/useAuth";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate({ fullName, email, phone, password, confirmPassword }) {
  const errors = {};

  const name = fullName.trim().replace(/\s+/g, " ");
  if (!name) errors.fullName = "Enter your full name";
  else if (name.length < 2) errors.fullName = "Full name must be at least 2 characters";

  if (!email.trim()) errors.email = "Enter your email address";
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = "Enter a valid email address";

  const digits = phone.replace(/\D/g, "");
  if (!phone.trim()) errors.phone = "Enter your mobile number";
  else if (digits.length < 7 || digits.length > 15) errors.phone = "Enter a valid mobile number";

  if (!password) errors.password = "Create a password";
  else if (password.length < 8) errors.password = "Password must be at least 8 characters";
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password))
    errors.password = "Password must contain at least one letter and one number";

  if (!confirmPassword) errors.confirmPassword = "Confirm your password";
  else if (confirmPassword !== password) errors.confirmPassword = "Passwords do not match";

  return errors;
}

export default function RegisterPage() {
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) return <Navigate to="/dashboard" replace />;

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
      await register({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
      });
      navigate("/login", { replace: true, state: { registered: true } });
    } catch (err) {
      if (err.status === 409) {
        // Email already registered → show it under the email field
        setErrors({ email: err.message });
      } else {
        // Backend field errors use backend names (full_name etc.) → map to form names
        const fe = err.fieldErrors || {};
        setErrors({ fullName: fe.full_name, email: fe.email, phone: fe.phone, password: fe.password });
        // Only show the top banner when there's no field to attach the message to
        if (!Object.keys(fe).length) setApiError(err.message);
      }
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Create your account" subtitle="Join the driver support portal in under a minute.">
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {apiError && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={18} /> {apiError}
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor="fullName">Full name</label>
          <input
            id="fullName"
            type="text"
            autoComplete="name"
            placeholder="Your full name"
            className={`input ${errors.fullName ? "has-error" : ""}`}
            value={form.fullName}
            onChange={(e) => update("fullName", e.target.value)}
          />
          {errors.fullName && <span className="field-error">{errors.fullName}</span>}
        </div>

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
          <label className="field-label" htmlFor="phone">Mobile number</label>
          <input
            id="phone"
            type="tel"
            autoComplete="tel"
            placeholder="+91 98765 43210"
            className={`input ${errors.phone ? "has-error" : ""}`}
            value={form.phone}
            onChange={(e) => update("phone", e.target.value)}
          />
          {errors.phone && <span className="field-error">{errors.phone}</span>}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="password">Password</label>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            placeholder="At least 8 characters, with a letter and a number"
            hasError={Boolean(errors.password)}
            value={form.password}
            onChange={(e) => update("password", e.target.value)}
          />
          {errors.password && <span className="field-error">{errors.password}</span>}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="confirmPassword">Confirm password</label>
          <PasswordInput
            id="confirmPassword"
            autoComplete="new-password"
            placeholder="Re-enter your password"
            hasError={Boolean(errors.confirmPassword)}
            value={form.confirmPassword}
            onChange={(e) => update("confirmPassword", e.target.value)}
          />
          {errors.confirmPassword && <span className="field-error">{errors.confirmPassword}</span>}
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? <><span className="spinner" /> Creating account…</> : "Create account"}
        </button>
      </form>

      <p className="auth-switch">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </AuthLayout>
  );
}