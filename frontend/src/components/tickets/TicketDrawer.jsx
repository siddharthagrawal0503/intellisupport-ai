import { useEffect, useState } from "react";
import { AlertCircle, Sparkles, X } from "lucide-react";
import StatusBadge from "../StatusBadge";
import { updateTicketStatus } from "../../services/ticketService";
import { CATEGORY_LABELS, formatDateTime } from "../../utils/format";

export default function TicketDrawer({ ticket, onClose, onUpdated }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const isClosed = ticket.status === "closed" || ticket.status === "resolved";

  async function toggleStatus() {
    setSaving(true);
    setError("");
    try {
      onUpdated(await updateTicketStatus(ticket.id, isClosed ? "open" : "closed"));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="drawer-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={`Ticket ${ticket.ticket_code}`}>
        <div className="modal-header">
          <div>
            <p className="drawer-code">{ticket.ticket_code}</p>
            <h2>{ticket.subject}</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>

        <div className="drawer-body">
          {ticket.summary && (
            <section className="ai-summary" aria-label="AI summary">
              <p className="ai-summary-label"><Sparkles size={14} /> AI summary</p>
              <p className="ai-summary-text">{ticket.summary}</p>
              {ticket.key_details?.length > 0 && (
                <ul className="ai-summary-chips">
                  {ticket.key_details.map((detail) => <li key={detail}>{detail}</li>)}
                </ul>
              )}
            </section>
          )}

          <dl className="drawer-facts">
            <div><dt>Status</dt><dd><StatusBadge status={ticket.status} /></dd></div>
            <div><dt>Category</dt><dd>{CATEGORY_LABELS[ticket.category]}</dd></div>
            <div><dt>Created</dt><dd>{formatDateTime(ticket.created_at)}</dd></div>
            <div><dt>Last updated</dt><dd>{formatDateTime(ticket.updated_at)}</dd></div>
          </dl>

          <h3 className="drawer-section">Description</h3>
          <p className="drawer-description">{ticket.description}</p>

          <h3 className="drawer-section">History</h3>
          <ol className="timeline">
            {[...ticket.events].reverse().map((ev) => (
              <li key={ev.id}>
                <span className="timeline-dot" />
                <p>{ev.message}</p>
                <time>{formatDateTime(ev.created_at)}</time>
              </li>
            ))}
          </ol>

          {error && <div className="alert alert-error"><AlertCircle size={18} /> {error}</div>}
        </div>

        <div className="drawer-footer">
          <button className={`btn ${isClosed ? "btn-primary" : "btn-secondary"}`} onClick={toggleStatus} disabled={saving}>
            {saving ? <><span className="spinner" /> Saving…</> : isClosed ? "Reopen ticket" : "Close ticket"}
          </button>
        </div>
      </aside>
    </div>
  );
}