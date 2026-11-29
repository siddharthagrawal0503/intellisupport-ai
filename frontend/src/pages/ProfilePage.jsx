import { useEffect, useState } from "react";
import { AlertCircle, BadgeCheck, CalendarDays, IdCard, LogOut, Mail, Phone, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { fetchCurrentDriver } from "../services/authService";
import { formatDate } from "../utils/format";
import "./ProfilePage.css";

function initials(name = "") {
  return name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

export default function ProfilePage() {
  const { driver: cached, logout } = useAuth();
  const navigate = useNavigate();
  const [driver, setDriver] = useState(cached);
  const [error, setError] = useState("");

  // Refresh from the API so the page always shows the latest account data.
  useEffect(() => {
    fetchCurrentDriver().then(setDriver).catch((err) => setError(err.message));
  }, []);

  if (!driver) return <div className="skeleton" style={{ height: 320, maxWidth: 760 }} />;

  const isActive = driver.status === "active";

  const rows = [
    { icon: IdCard, label: "Driver ID", value: driver.driver_code },
    { icon: BadgeCheck, label: "Full name", value: driver.full_name },
    { icon: Mail, label: "Email", value: driver.email },
    { icon: Phone, label: "Phone number", value: driver.phone },
    { icon: ShieldCheck, label: "Account status", value: (
      <span className={`status-pill ${isActive ? "ok" : "bad"}`}>{driver.status}</span>
    ) },
    { icon: CalendarDays, label: "Registration date", value: formatDate(driver.created_at) },
  ];

  return (
    <div className="profile-page">
      {error && <div className="alert alert-error"><AlertCircle size={18} /> Showing saved details. {error}</div>}

      <section className="card profile-hero">
        <span className="profile-avatar">{initials(driver.full_name)}</span>
        <div>
          <h2>{driver.full_name}</h2>
          <p>{driver.driver_code} · Delivery driver</p>
        </div>
      </section>

      <section className="card">
        <h3 className="card-title">Account details</h3>
        <dl className="profile-list">
          {rows.map(({ icon: Icon, label, value }) => (
            <div key={label} className="profile-row">
              <dt><Icon size={17} /> {label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p className="profile-note">
          Need to change your details? Ask the AI assistant to raise an Account ticket and the support team will update them.
        </p>
      </section>

      <button className="btn btn-secondary profile-logout" onClick={() => { logout(); navigate("/login", { replace: true }); }}>
        <LogOut size={18} /> Log out
      </button>
    </div>
  );
}