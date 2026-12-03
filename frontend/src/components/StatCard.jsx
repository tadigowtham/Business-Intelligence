import React from "react";

export default function StatCard({ label, value, note, icon: Icon, tone = "blue" }) {
  return (
    <div className="kpi-card">
      <div>
        <div className="kpi-label">{label}</div>
        <div className="kpi-value">{value}</div>
        {note && <div className="kpi-note">{note}</div>}
      </div>
      {Icon && (
        <div className={`kpi-icon ${tone}`}>
          <Icon size={21} />
        </div>
      )}
    </div>
  );
}
