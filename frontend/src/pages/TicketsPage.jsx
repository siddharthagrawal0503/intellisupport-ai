import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AlertCircle, MessageSquare, Ticket } from "lucide-react";
import TicketDrawer from "../components/tickets/TicketDrawer";
import StatusBadge from "../components/StatusBadge";
import { fetchTickets } from "../services/ticketService";
import { CATEGORY_LABELS, formatDate } from "../utils/format";
import "./TicketsPage.css";

const FILTERS = [
  { id: "all", label: "All", match: () => true },
  { id: "open", label: "Open", match: (t) => t.status === "open" || t.status === "in_progress" },
  { id: "closed", label: "Closed", match: (t) => t.status === "closed" || t.status === "resolved" },
];

// "You have 3 tickets: 1 open · 2 closed" (built from the data, no AI call needed)
function overviewText(tickets) {
  const count = (statuses) => tickets.filter((t) => statuses.includes(t.status)).length;
  const parts = [
    [count(["open"]), "open"],
    [count(["in_progress"]), "in progress"],
    [count(["resolved", "closed"]), "closed"],
  ]
    .filter(([n]) => n > 0)
    .map(([n, label]) => `${n} ${label}`);
  const total = `${tickets.length} ticket${tickets.length === 1 ? "" : "s"}`;
  return `You have ${total}: ${parts.join(" · ")}`;
}

export default function TicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const location = useLocation();
  // Opened from a ticket card in chat? Show that ticket straight away.
  const [selectedId, setSelectedId] = useState(location.state?.openTicketId ?? null);

  const [reloadKey, setReloadKey] = useState(0);

  // Load when the page opens (and again whenever reloadKey changes).
  useEffect(() => {
    let ignore = false;
    fetchTickets()
      .then((result) => {
        if (!ignore) {
          setTickets(result);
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

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.id, tickets.filter(f.match).length])),
    [tickets]
  );
  const visible = tickets.filter(FILTERS.find((f) => f.id === filter).match);
  const selected = tickets.find((t) => t.id === selectedId);

  function handleUpdated(updated) {
    setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  }

  const closeDrawer = useCallback(() => setSelectedId(null), []);

  return (
    <div className="tickets-page">
      <div className="page-header">
        <div>
          <h2>Support tickets</h2>
          <p>Tickets are raised by the AI assistant when your issue needs a person. Follow them here.</p>
        </div>
        <Link to="/chat" className="btn btn-primary">
          <MessageSquare size={18} /> Get help
        </Link>
      </div>

      {!loading && !error && tickets.length > 0 && (
        <p className="tickets-overview">{overviewText(tickets)}</p>
      )}

      <div className="card tickets-card">
        <div className="filter-tabs" role="tablist">
          {FILTERS.map((f) => (
            <button key={f.id} role="tab" aria-selected={filter === f.id}
              className={`filter-tab ${filter === f.id ? "active" : ""}`} onClick={() => setFilter(f.id)}>
              {f.label} <span className="filter-count">{counts[f.id]}</span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="tickets-loading">
            {[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 52 }} />)}
          </div>
        ) : error ? (
          <div className="state-card">
            <AlertCircle size={28} color="var(--danger)" />
            <p>{error}</p>
            <button className="btn btn-primary" onClick={retry}>Try again</button>
          </div>
        ) : visible.length === 0 ? (
          <div className="state-card">
            <Ticket size={28} color="var(--text-faint)" />
            <h3>{tickets.length === 0 ? "No tickets yet" : "No tickets here"}</h3>
            <p>
              {tickets.length === 0
                ? "Chat with the assistant. If your issue needs a person, it will raise a ticket for you."
                : "Try another filter."}
            </p>
            {tickets.length === 0 && (
              <Link to="/chat" className="btn btn-primary"><MessageSquare size={18} /> Chat with the assistant</Link>
            )}
          </div>
        ) : (
          <table className="tickets-table">
            <thead>
              <tr>
                <th>Ticket ID</th>
                <th>Subject</th>
                <th className="hide-sm">Category</th>
                <th>Status</th>
                <th className="hide-sm">Created</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((t) => (
                <tr key={t.id} onClick={() => setSelectedId(t.id)} tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && setSelectedId(t.id)}>
                  <td className="ticket-code">{t.ticket_code}</td>
                  <td className="ticket-subject-cell">
                    {t.subject}
                    {t.summary && <span className="ticket-summary">{t.summary}</span>}
                  </td>
                  <td className="hide-sm">{CATEGORY_LABELS[t.category]}</td>
                  <td><StatusBadge status={t.status} /></td>
                  <td className="hide-sm muted">{formatDate(t.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selected && <TicketDrawer ticket={selected} onClose={closeDrawer} onUpdated={handleUpdated} />}
    </div>
  );
}