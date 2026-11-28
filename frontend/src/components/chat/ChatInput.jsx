import { useEffect, useRef } from "react";
import { SendHorizontal } from "lucide-react";

export default function ChatInput({ value, onChange, onSend, disabled }) {
  const ref = useRef(null);

  // Grow the textarea with its content, up to ~5 lines.
  useEffect(() => {
    const el = ref.current;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [value]);

  function handleKeyDown(e) {
    // Enter sends; Shift+Enter makes a new line.
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  }

  const canSend = value.trim().length > 0 && !disabled;

  return (
    <div className="chat-input">
      <textarea
        ref={ref}
        rows={1}
        placeholder="Type your message…"
        value={value}
        maxLength={4000}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        aria-label="Message"
      />
      <button className="chat-send" onClick={onSend} disabled={!canSend} aria-label="Send message">
        <SendHorizontal size={18} />
      </button>
    </div>
  );
}