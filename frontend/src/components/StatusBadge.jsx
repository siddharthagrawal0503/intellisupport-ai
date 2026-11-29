import { STATUS_LABELS } from "../utils/format";

const STYLES = {
  open: { background: "var(--blue-100)", color: "var(--link-strong)" },
  in_progress: { background: "var(--warning-bg)", color: "var(--warning)" },
  resolved: { background: "var(--success-bg)", color: "var(--success)" },
  closed: { background: "var(--surface-muted)", color: "var(--text-muted)" },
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