import { NavLink } from "react-router-dom";
import { LayoutDashboard, LogOut, MessageSquareText, Ticket, User, X } from "lucide-react";
import Logo from "../Logo";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/chat", label: "AI Support", icon: MessageSquareText },
  { to: "/tickets", label: "My Tickets", icon: Ticket },
  { to: "/profile", label: "My Profile", icon: User },
];

export default function Sidebar({ open, onClose, onLogout }) {
  return (
    <aside className={`sidebar ${open ? "is-open" : ""}`} aria-label="Main navigation">
      <div className="sidebar-header">
        <Logo light />
        <button className="sidebar-close" onClick={onClose} aria-label="Close menu">
          <X size={20} />
        </button>
      </div>

      <nav className="sidebar-nav">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} onClick={onClose} className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}>
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>

      <button className="nav-item sidebar-logout" onClick={onLogout}>
        <LogOut size={18} />
        Logout
      </button>
    </aside>
  );
}