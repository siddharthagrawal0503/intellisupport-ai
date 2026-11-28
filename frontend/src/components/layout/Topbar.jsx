import { Link } from "react-router-dom";
import { Bell, Menu } from "lucide-react";

function initials(name = "") {
  return name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("");
}

export default function Topbar({ title, driver, onMenuClick }) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button className="icon-btn topbar-menu" onClick={onMenuClick} aria-label="Open menu">
          <Menu size={20} />
        </button>
        <h1 className="topbar-title">{title}</h1>
      </div>

      <div className="topbar-right">
        <Link to="/tickets" className="icon-btn" aria-label="View ticket updates" title="Ticket updates">
          <Bell size={19} />
        </Link>
        <Link to="/profile" className="topbar-user">
          <span className="avatar">{initials(driver?.full_name)}</span>
          <span className="topbar-name">{driver?.full_name}</span>
        </Link>
      </div>
    </header>
  );
}