import { MessageSquareText, ShieldCheck, Ticket } from "lucide-react";
import Logo from "./Logo";
import "./AuthLayout.css";

const highlights = [
  { icon: MessageSquareText, title: "24/7 AI support", text: "Get answers about payments, deliveries and your account in seconds." },
  { icon: Ticket, title: "Track every issue", text: "The assistant raises tickets for you. Follow their status in one place." },
  { icon: ShieldCheck, title: "Secure by design", text: "Your account and data are protected at every step." },
];

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="auth-page">
      <aside className="auth-brand">
        <Logo light />
        <div>
          <h2 className="auth-brand-title">Support that keeps you moving.</h2>
          <ul className="auth-highlights">
            {highlights.map(({ icon: Icon, title: t, text }) => (
              <li key={t}>
                <span className="auth-highlight-icon"><Icon size={18} /></span>
                <div>
                  <strong>{t}</strong>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="auth-brand-footer">© {new Date().getFullYear()} IntelliSupport AI</p>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-mobile-logo"><Logo /></div>
          <h1 className="auth-title">{title}</h1>
          <p className="auth-subtitle">{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  );
}