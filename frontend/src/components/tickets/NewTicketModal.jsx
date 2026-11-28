import { useEffect, useRef, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { createTicket } from "../../services/ticketService";
import { CATEGORY_LABELS } from "../../utils/format";

const EMPTY = { subject: "", category: "", description: "" };

function validate({ subject, category, description }) {
  const errors = {};
  if (subject.trim().length < 4) errors.subject = "Enter a subject of at least 4 characters";
  if (!category) errors.category = "Choose a category";
  if (description.trim().length < 10) errors.description = "Describe the issue in at least 10 characters";
  return errors;
}

export default function NewTicketModal({ onClose, onCreated }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const firstField = useRef(null);

  useEffect(() => {
    firstField.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
    setApiError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      const ticket = await createTicket({
        subject: form.subject.trim(),
        category: form.category,
        description: form.description.trim(),
      });
      onCreated(ticket);
    } catch (err) {
      setApiError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="new-ticket-title">
        <div className="modal-header">
          <h2 id="new-ticket-title">New support ticket</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit} noValidate>
          {apiError && <div className="alert alert-error"><AlertCircle size={18} /> {apiError}</div>}

          <div className="field">
            <label className="field-label" htmlFor="subject">Subject</label>
            <input ref={firstField} id="subject" className={`input ${errors.subject ? "has-error" : ""}`}
              placeholder="Payout for last week not received" maxLength={160}
              value={form.subject} onChange={(e) => update("subject", e.target.value)} />
            {errors.subject && <span className="field-error">{errors.subject}</span>}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="category">Category</label>
            <select id="category" className={`input ${errors.category ? "has-error" : ""}`}
              value={form.category} onChange={(e) => update("category", e.target.value)}>
              <option value="">Select a category</option>
              {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            {errors.category && <span className="field-error">{errors.category}</span>}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="description">Description</label>
            <textarea id="description" rows={5} maxLength={4000}
              className={`input textarea ${errors.description ? "has-error" : ""}`}
              placeholder="Include dates, order IDs, amounts and anything else that helps us look into it."
              value={form.description} onChange={(e) => update("description", e.target.value)} />
            <div className="field-row">
              {errors.description ? <span className="field-error">{errors.description}</span> : <span />}
              <span className="field-hint">{form.description.length}/4000</span>
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? <><span className="spinner" /> Submitting…</> : "Submit ticket"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}