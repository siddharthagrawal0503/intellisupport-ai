import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle, ArrowRight, Banknote, CircleUserRound, MessageSquareText, PackageCheck,
  RefreshCw, Smartphone, Ticket, Truck, Wallet,
} from "lucide-react";
import StatCard from "../components/StatCard";
import StatusBadge from "../components/StatusBadge";
import { useAuth } from "../hooks/useAuth";
import { fetchDashboard } from "../services/dashboardService";
import { CATEGORY_LABELS, formatCurrency, formatDate, formatDateTime, formatNumber } from "../utils/format";
import "./DashboardPage.css";

const QUICK_ACTIONS = [
  { label: "Payment issue", icon: Banknote, question: "My payment has not been received." },
  { label: "Delivery issue", icon: Truck, question: "I have a delivery issue." },
  { label: "Account blocked", icon: CircleUserRound, question: "My account is blocked." },
  { label: "App problem", icon: Smartphone, question: "I have an app-related problem." },
];

const ACTIVITY_ICONS = {
  ticket_created: Ticket,
  ticket_updated: RefreshCw,
  conversation: MessageSquareText,
  account: CircleUserRound,
};

export default function DashboardPage() {
  const { driver } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const [reloadKey, setReloadKey] = useState(0);

  // Load when the page opens (and again whenever reloadKey changes).
  // setState only runs in the promise callbacks; `ignore` drops responses after leaving the page.
  useEffect(() => {
    let ignore = false;
    fetchDashboard()
      .then((result) => {
        if (!ignore) {
          setData(result);
          setError("");
        }
      })
      .catch((err) => !ignore && setError(err.message))
      .finally(() => !ignore && setLoading(false));
    return () => {
      ignore = true;
    };
  }, [reloadKey]);

  function retry() {
    setLoading(true);
    setError("");
    setReloadKey((k) => k + 1);
  }

  const firstName = driver?.full_name?.split(" ")[0] || "there";

  if (loading && !data) return <DashboardSkeleton />;

  if (error && !data) {
    return (
      <div className="card state-card">
        <AlertCircle size={28} color="var(--danger)" />
        <h2>Couldn't load your dashboard</h2>
        <p>{error}</p>
        <button className="btn btn-primary" onClick={retry}>Try again</button>
      </div>
    );
  }

  const { demo_metrics: demo } = data;

  return (
    <div className="dashboard">
      <section className="welcome card">
        <div>
          <h2>Welcome back, {firstName} 👋</h2>
          <p>Need help with a delivery, payment or your account? Our AI assistant is available 24/7.</p>
        </div>
        <Link to="/chat" className="btn btn-primary">
          <MessageSquareText size={18} /> Start a conversation
        </Link>
      </section>

      <section className="stats-grid">
        <StatCard icon={PackageCheck} label="Deliveries completed" value={formatNumber(demo.deliveries_completed)} demo />
        <StatCard icon={Wallet} label="Total earnings" value={formatCurrency(demo.total_earnings, demo.currency)} demo />
        <StatCard icon={Ticket} label="Open support tickets" value={data.open_tickets} />
        <StatCard icon={MessageSquareText} label="Total conversations" value={data.total_conversations} />
      </section>
      <p className="demo-note">Demo: {demo.note}</p>

      <section className="card">
        <h3 className="card-title">Quick support</h3>
        <div className="quick-actions">
          {QUICK_ACTIONS.map(({ label, icon: Icon, question }) => (
            <button key={label} className="quick-action" onClick={() => navigate("/chat", { state: { question } })}>
              <span className="quick-action-icon"><Icon size={18} /></span>
              {label}
              <ArrowRight size={16} className="quick-action-arrow" />
            </button>
          ))}
        </div>
      </section>

      <div className="dashboard-columns">
        <section className="card">
          <div className="card-header">
            <h3 className="card-title">Recent support tickets</h3>
            <Link to="/tickets" className="card-link">View all</Link>
          </div>
          {data.recent_tickets.length === 0 ? (
            <p className="empty-text">No tickets yet. Raise one from My Tickets if you need a person to look into something.</p>
          ) : (
            <ul className="ticket-list">
              {data.recent_tickets.map((t) => (
                <li key={t.id}>
                  <div>
                    <p className="ticket-subject">{t.subject}</p>
                    <p className="ticket-meta">{t.ticket_code} · {CATEGORY_LABELS[t.category]} · {formatDate(t.created_at)}</p>
                  </div>
                  <StatusBadge status={t.status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="dashboard-side">
          <section className="card">
            <div className="card-header">
              <h3 className="card-title">Account information</h3>
              <Link to="/profile" className="card-link">Profile</Link>
            </div>
            <dl className="info-list">
              <div><dt>Driver ID</dt><dd>{data.driver.driver_code}</dd></div>
              <div><dt>Email</dt><dd>{data.driver.email}</dd></div>
              <div><dt>Phone</dt><dd>{data.driver.phone}</dd></div>
              <div><dt>Status</dt><dd className="status-active">{data.driver.status}</dd></div>
            </dl>
          </section>

          <section className="card">
            <h3 className="card-title">Recent activity</h3>
            <ul className="activity-list">
              {data.recent_activity.map((item, i) => {
                const Icon = ACTIVITY_ICONS[item.type] || Ticket;
                return (
                  <li key={i}>
                    <span className="activity-icon"><Icon size={15} /></span>
                    <div>
                      <p className="activity-title">{item.title}</p>
                      <p className="activity-meta">{item.description} · {formatDateTime(item.created_at)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="dashboard" aria-busy="true" aria-label="Loading dashboard">
      <div className="skeleton" style={{ height: 96 }} />
      <div className="stats-grid">
        {[1, 2, 3, 4].map((i) => <div key={i} className="skeleton" style={{ height: 118 }} />)}
      </div>
      <div className="skeleton" style={{ height: 120 }} />
    </div>
  );
}