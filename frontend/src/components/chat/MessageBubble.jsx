import { Link } from "react-router-dom";
import { AlertCircle, RotateCcw, Sparkles, Ticket } from "lucide-react";
import { formatTime } from "../../utils/format";

export default function MessageBubble({ message, userInitials, onRetry }) {
  const isUser = message.role === "user";

  return (
    <div className={`msg-row ${isUser ? "from-user" : "from-ai"}`}>
      {!isUser && <span className="msg-avatar ai"><Sparkles size={15} /></span>}
      <div className="msg-body">
        <div className={`msg-bubble ${message.failed ? "failed" : ""}`}>{message.content}</div>
        {message.ticket && (
          <Link to="/tickets" state={{ openTicketId: message.ticket.id }} className="msg-ticket">
            <Ticket size={16} />
            <span><strong>{message.ticket.ticket_code}</strong> raised · {message.ticket.subject}</span>
          </Link>
        )}
        <div className="msg-meta">
          {message.failed ? (
            <button className="msg-retry" onClick={() => onRetry(message)}>
              <AlertCircle size={13} /> Not sent · <RotateCcw size={13} /> Retry
            </button>
          ) : message.pending ? (
            "Sending…"
          ) : (
            formatTime(message.created_at)
          )}
        </div>
      </div>
      {isUser && <span className="msg-avatar user">{userInitials}</span>}
    </div>
  );
}
