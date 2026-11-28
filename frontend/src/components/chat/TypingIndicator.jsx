import { Sparkles } from "lucide-react";

export default function TypingIndicator() {
  return (
    <div className="msg-row from-ai" aria-live="polite" aria-label="Assistant is typing">
      <span className="msg-avatar ai"><Sparkles size={15} /></span>
      <div className="msg-bubble typing">
        <span /><span /><span />
      </div>
    </div>
  );
}