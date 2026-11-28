import { MessageSquarePlus } from "lucide-react";
import { formatDate } from "../../utils/format";

export default function ConversationList({ conversations, activeId, loading, error, onSelect, onNew, onRetry }) {
  return (
    <aside className="conv-panel">
      <button className="btn btn-primary btn-block" onClick={onNew}>
        <MessageSquarePlus size={18} /> New conversation
      </button>

      <p className="conv-heading">Conversation history</p>

      {loading && <p className="conv-empty">Loading…</p>}
      {error && (
        <p className="conv-empty">
          {error} <button className="link-btn" onClick={onRetry}>Retry</button>
        </p>
      )}
      {!loading && !error && conversations.length === 0 && (
        <p className="conv-empty">Your past conversations will appear here.</p>
      )}

      <ul className="conv-list">
        {conversations.map((c) => (
          <li key={c.id}>
            <button className={`conv-item ${c.id === activeId ? "active" : ""}`} onClick={() => onSelect(c.id)}>
              <span className="conv-title">{c.title}</span>
              <span className="conv-preview">{c.last_message}</span>
              <span className="conv-date">{formatDate(c.updated_at)}</span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}