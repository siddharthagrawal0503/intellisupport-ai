const IST = "Asia/Kolkata";

export function formatDateTime(value) {
  return new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: IST });
}

export function formatDate(value) {
  return new Date(value).toLocaleDateString("en-IN", { dateStyle: "medium", timeZone: IST });
}

export function formatTime(value) {
  return new Date(value).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: IST });
}

// Indian rupees with Indian digit grouping, e.g. ₹1,23,456
export function formatCurrency(amount, currency = "INR") {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

export function formatNumber(value) {
  return new Intl.NumberFormat("en-IN").format(value);
}

export const CATEGORY_LABELS = {
  payment: "Payment",
  delivery: "Delivery",
  account: "Account",
  technical: "Technical issue",
  other: "Other",
};

export const STATUS_LABELS = {
  open: "Open",
  in_progress: "In progress",
  resolved: "Resolved",
  closed: "Closed",
};