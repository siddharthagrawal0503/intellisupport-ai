import { Headset } from "lucide-react";

export default function Logo({ light = false }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <span
        style={{
          width: 34, height: 34, borderRadius: 10, background: "var(--blue)", color: "#fff",
          display: "grid", placeItems: "center",
        }}
      >
        <Headset size={18} />
      </span>
      <span style={{ fontWeight: 700, fontSize: 17, color: light ? "#fff" : "var(--navy)" }}>
        IntelliSupport <span style={{ color: light ? "#93b4ff" : "var(--blue)" }}>AI</span>
      </span>
    </div>
  );
}