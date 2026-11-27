import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export default function PasswordInput({ hasError, ...props }) {
  const [visible, setVisible] = useState(false);

  return (
    <div style={{ position: "relative" }}>
      <input
        {...props}
        type={visible ? "text" : "password"}
        className={`input ${hasError ? "has-error" : ""}`}
        style={{ paddingRight: 42 }}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        style={{
          position: "absolute", right: 6, top: 6, width: 30, height: 30, border: 0,
          background: "transparent", color: "var(--text-muted)", cursor: "pointer",
          display: "grid", placeItems: "center", borderRadius: 6,
        }}
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}