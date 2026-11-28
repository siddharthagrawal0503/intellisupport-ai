export default function StatCard({ icon: Icon, label, value, demo = false }) {
  return (
    <div className="card stat-card">
      <div className="stat-card-top">
        <span className="stat-icon"><Icon size={18} /></span>
        {demo && <span className="demo-badge" title="Sample data, not connected to a delivery system yet">Demo</span>}
      </div>
      <p className="stat-label">{label}</p>
      <p className="stat-value">{value}</p>
    </div>
  );
}