import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, History, Sparkles } from "lucide-react";
import ChatInput from "../components/chat/ChatInput";
import ConversationList from "../components/chat/ConversationList";
import MessageBubble from "../components/chat/MessageBubble";
import TypingIndicator from "../components/chat/TypingIndicator";
import { useAuth } from "../hooks/useAuth";
import { fetchConversation, fetchConversations, sendChatMessage } from "../services/chatService";
import "./ChatPage.css";

const SUGGESTED_QUESTIONS = [
  "My payment has not been received.",
  "I have a delivery issue.",
  "My account is blocked.",
  "I want to report a customer issue.",
  "I have an app-related problem.",
];

function initials(name = "") {
  return name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

export default function ChatPage() {
  const { driver } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [conversations, setConversations] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");

  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadError, setThreadError] = useState("");

  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false); // mobile only

  const bottomRef = useRef(null);
  const autoSent = useRef(false);
  // Goes up every time the driver switches chat. Slow requests from an
  // older view check it and drop their result instead of showing it in the wrong chat.
  const viewRef = useRef(0);

  const loadConversations = useCallback(async () => {
    setListLoading(true);
    setListError("");
    try {
      setConversations(await fetchConversations());
    } catch (err) {
      setListError(err.message);
    } finally {
      setListLoading(false);
    }
  }, []);

  // First load of the history list. setState only happens in the promise callbacks.
  // (loadConversations is still used after sending a message and by the Retry link.)
  useEffect(() => {
    let ignore = false;
    fetchConversations()
      .then((list) => !ignore && setConversations(list))
      .catch((err) => !ignore && setListError(err.message))
      .finally(() => !ignore && setListLoading(false));
    return () => {
      ignore = true;
    };
  }, []);

  // Keep the newest message in view.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  async function openConversation(id) {
    setHistoryOpen(false);
    if (id === activeId) return;
    const view = ++viewRef.current;
    setActiveId(id);
    setMessages([]);
    setThreadError("");
    setThreadLoading(true);
    try {
      const detail = await fetchConversation(id);
      if (viewRef.current === view) setMessages(detail.messages);
    } catch (err) {
      if (viewRef.current === view) setThreadError(err.message);
    } finally {
      if (viewRef.current === view) setThreadLoading(false);
    }
  }

  function startNewConversation() {
    viewRef.current += 1;
    setHistoryOpen(false);
    setActiveId(null);
    setMessages([]);
    setThreadError("");
    setInput("");
  }

  const send = useCallback(
    async (text, retryOf = null) => {
      const content = text.trim();
      if (!content || sending) return;

      const tempId = retryOf?.id ?? `temp-${Date.now()}`;
      const pending = { id: tempId, role: "user", content, pending: true };

      // Show the driver's message straight away ("optimistic UI").
      setMessages((prev) => (retryOf ? prev.map((m) => (m.id === tempId ? pending : m)) : [...prev, pending]));
      setInput("");
      setSending(true);
      setThreadError("");

      const view = viewRef.current;
      try {
        const res = await sendChatMessage(content, activeId);
        if (viewRef.current !== view) {
          loadConversations(); // driver switched chat: the reply is saved, just refresh the list
          return;
        }
        setMessages((prev) => [...prev.filter((m) => m.id !== tempId), res.user_message, res.assistant_message]);
        setActiveId(res.conversation_id);
        loadConversations(); // refresh the history list (new title / order)
      } catch (err) {
        if (viewRef.current !== view) return;
        setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m)));
        setThreadError(err.message);
      } finally {
        setSending(false);
      }
    },
    [activeId, sending, loadConversations]
  );

  // A quick action on the dashboard sends its question here once.
  useEffect(() => {
    const question = location.state?.question;
    if (question && !autoSent.current) {
      autoSent.current = true;
      navigate(location.pathname, { replace: true, state: null }); // so a refresh doesn't resend it
      send(question);
    }
  }, [location, navigate, send]);

  const isEmpty = messages.length === 0 && !threadLoading;

  return (
    <div className={`chat-page ${historyOpen ? "history-open" : ""}`}>
      <ConversationList
        conversations={conversations}
        activeId={activeId}
        loading={listLoading}
        error={listError}
        onSelect={openConversation}
        onNew={startNewConversation}
        onRetry={loadConversations}
      />

      <section className="chat-panel">
        <header className="chat-header">
          <span className="msg-avatar ai lg"><Sparkles size={18} /></span>
          <div>
            <p className="chat-header-title">IntelliSupport Assistant</p>
            <p className="chat-header-sub"><span className="online-dot" /> Online · Powered by Claude</p>
          </div>
          <button className="icon-btn chat-history-btn" onClick={() => setHistoryOpen((o) => !o)} aria-label="Conversation history">
            <History size={19} />
          </button>
        </header>

        <div className="chat-messages">
          {threadLoading && <p className="chat-status">Loading conversation…</p>}

          {isEmpty && (
            <div className="chat-welcome">
              <span className="msg-avatar ai xl"><Sparkles size={24} /></span>
              <h2>Hi {driver?.full_name?.split(" ")[0]}, how can I help?</h2>
              <p>Ask about payments, deliveries, your account or the app. Pick a common question or type your own.</p>
              <div className="suggestions">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button key={q} className="suggestion" onClick={() => send(q)} disabled={sending}>{q}</button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => (
            <MessageBubble key={m.id} message={m} userInitials={initials(driver?.full_name)} onRetry={(msg) => send(msg.content, msg)} />
          ))}

          {sending && <TypingIndicator />}

          {threadError && (
            <div className="alert alert-error chat-error" role="alert">
              <AlertCircle size={18} /> {threadError}
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <ChatInput value={input} onChange={setInput} onSend={() => send(input)} disabled={sending} />
        <p className="chat-disclaimer">AI answers can be wrong. For payouts and account changes, ask the assistant to raise a ticket so a person can check.</p>
      </section>
    </div>
  );
}