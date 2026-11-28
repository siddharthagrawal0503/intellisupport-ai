import { STATUS_LABELS } from "../utils/format";

const STYLES = {
  open: { background: "#dbeafe", color: "#1d4ed8" },
  in_progress: { background: "var(--warning-bg)", color: "var(--warning)" },
  resolved: { background: "var(--success-bg)", color: "var(--success)" },
  closed: { background: "#eef1f6", color: "var(--text-muted)" },
};

export default function StatusBadge({ status }) {
  return (
    <span
      style={{
        ...STYLES[status],
        display: "inline-block", padding: "2px 10px", borderRadius: 999,
        fontSize: 12, fontWeight: 600, whiteSpace: "nowrap",
      }}
    >
      {STATUS_LABELS[status] || status}
    </span>
  );
}