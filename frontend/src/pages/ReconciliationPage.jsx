import React, { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Plus, Trash2 } from "lucide-react";
import { api } from "../services/api";
import Modal from "../components/Modal";
import StatusBadge from "../components/StatusBadge";

const DASHBOARD_COLUMNS = [
  "Sales Dashboard",
  "Finance Dashboard",
  "Marketing Dashboard",
  "Operations Dashboard",
];

function formatNumber(value) {
  if (value === null || value === undefined) return "—";
  return Number(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function ReconciliationPage() {
  const [recData, setRecData] = useState({ records: [], comparison_matrix: [], periods: [] });
  const [metrics, setMetrics] = useState([]);
  const [dashboards, setDashboards] = useState([]);
  const [metricFilter, setMetricFilter] = useState("");
  const [periodFilter, setPeriodFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    metric_id: "",
    dashboard_id: "",
    period_label: "Q3 2026",
    standard_value: "",
    dashboard_value: "",
    notes: "",
  });

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [rec, mList, dList] = await Promise.all([
        api.getReconciliation({
          metric_id: metricFilter,
          period: periodFilter === "All" ? "" : periodFilter,
        }),
        api.getMetrics(),
        api.getDashboards(),
      ]);
      setRecData(rec);
      setMetrics(mList);
      setDashboards(dList);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [metricFilter, periodFilter]);

  const openModal = () => {
    setForm({
      metric_id: metrics[0]?.id || "",
      dashboard_id: dashboards[0]?.id || "",
      period_label: recData.periods[0] || "Q3 2026",
      standard_value: "",
      dashboard_value: "",
      notes: "",
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.saveReconciliation(form);
      setModalOpen(false);
      setFeedback("Reconciliation entry saved and variance calculated.");
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (recordId) => {
    if (!window.confirm("Delete this reconciliation record?")) return;
    try {
      await api.deleteReconciliation(recordId);
      setFeedback("Reconciliation record deleted.");
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  // Prepare Recharts grouped BarChart data from comparison_matrix
  const chartData = recData.comparison_matrix.slice(0, 6).map((row) => ({
    label: `${row.metric_name} (${row.period_label})`,
    "Standard Value": row.standard_value,
    "Sales Dashboard": row.dashboards["Sales Dashboard"]?.dashboard_value ?? null,
    "Finance Dashboard": row.dashboards["Finance Dashboard"]?.dashboard_value ?? null,
    "Marketing Dashboard": row.dashboards["Marketing Dashboard"]?.dashboard_value ?? null,
    "Operations Dashboard": row.dashboards["Operations Dashboard"]?.dashboard_value ?? null,
  }));

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Metric Reconciliation</h2>
          <p>
            Compare numerical values reported across dashboards against the semantic layer standard
            value to quantify financial & operational impact.
          </p>
        </div>
        <button className="btn btn-primary" onClick={openModal}>
          <Plus size={16} />
          Add Reconciliation Entry
        </button>
      </div>

      {feedback && (
        <div className="alert alert-success">
          <span>{feedback}</span>
          <button className="btn btn-sm btn-secondary" onClick={() => setFeedback("")}>
            Dismiss
          </button>
        </div>
      )}
      {error && <div className="alert alert-error">{error}</div>}

      {/* Filters */}
      <div className="toolbar">
        <select
          className="select-filter"
          value={metricFilter}
          onChange={(e) => setMetricFilter(e.target.value)}
        >
          <option value="">All Metrics</option>
          {metrics.map((m) => (
            <option key={m.id} value={m.id}>
              {m.metric_name}
            </option>
          ))}
        </select>

        <select
          className="select-filter"
          value={periodFilter}
          onChange={(e) => setPeriodFilter(e.target.value)}
        >
          <option value="All">All Periods</option>
          {recData.periods.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      {/* Comparison Chart */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Standard vs. Dashboard Reported Values</div>
            <div className="card-subtitle">
              Visual comparison highlighting numeric divergence caused by inconsistent definitions
            </div>
          </div>
        </div>
        <div className="card-body" style={{ height: 300 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="label" tick={{ fontSize: 11.5 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(val) => formatNumber(val)} />
              <Legend />
              <Bar dataKey="Standard Value" fill="#0f172a" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Sales Dashboard" fill="#2563eb" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Finance Dashboard" fill="#dc2626" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Marketing Dashboard" fill="#16a34a" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Operations Dashboard" fill="#f59e0b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Cross-Dashboard Matrix */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Cross-Dashboard Value Comparison Matrix</div>
            <div className="card-subtitle">
              Side-by-side comparison of Standard Metric Value vs. Dashboard Values
            </div>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Metric</th>
                <th>Period</th>
                <th>Standard Metric Value</th>
                {DASHBOARD_COLUMNS.map((col) => (
                  <th key={col}>{col}</th>
                ))}
                <th>Max Difference</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="empty-state">
                    Loading reconciliation matrix...
                  </td>
                </tr>
              ) : recData.comparison_matrix.length === 0 ? (
                <tr>
                  <td colSpan={9} className="empty-state">
                    No reconciliation entries found.
                  </td>
                </tr>
              ) : (
                recData.comparison_matrix.map((row) => (
                  <tr key={`${row.metric_id}-${row.period_label}`}>
                    <td>
                      <strong>{row.metric_name}</strong>
                      <div style={{ fontSize: 11.5, color: "#64748b" }}>{row.category}</div>
                    </td>
                    <td>
                      <span className="badge badge-neutral">{row.period_label}</span>
                    </td>
                    <td style={{ fontWeight: 700 }}>{formatNumber(row.standard_value)}</td>
                    {DASHBOARD_COLUMNS.map((dashName) => {
                      const cell = row.dashboards[dashName];
                      if (!cell) {
                        return (
                          <td key={dashName} style={{ color: "#94a3b8" }}>
                            —
                          </td>
                        );
                      }
                      const hasDiff = cell.status === "Discrepancy";
                      return (
                        <td key={dashName}>
                          <div style={{ fontWeight: 600, color: hasDiff ? "#991b1b" : "#166534" }}>
                            {formatNumber(cell.dashboard_value)}
                          </div>
                          {hasDiff && (
                            <div style={{ fontSize: 11.5, color: "#dc2626" }}>
                              {cell.variance_amount > 0 ? "+" : ""}
                              {formatNumber(cell.variance_amount)} ({cell.variance_percent}%)
                            </div>
                          )}
                        </td>
                      );
                    })}
                    <td
                      style={{
                        fontWeight: 700,
                        color: row.max_abs_variance !== 0 ? "#991b1b" : "#166534",
                      }}
                    >
                      {row.max_abs_variance > 0 ? "+" : ""}
                      {formatNumber(row.max_abs_variance)}
                    </td>
                    <td>
                      <StatusBadge status={row.overall_status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detailed Ledger */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Reconciliation Audit Ledger</div>
            <div className="card-subtitle">Individual dashboard reconciliation records stored in MySQL</div>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Metric</th>
                <th>Dashboard</th>
                <th>Period</th>
                <th>Standard Value</th>
                <th>Dashboard Value</th>
                <th>Difference</th>
                <th>Variance %</th>
                <th>Status</th>
                <th>Notes</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {recData.records.map((r) => (
                <tr key={r.id}>
                  <td>
                    <strong>{r.metric_name}</strong>
                  </td>
                  <td>{r.dashboard_name}</td>
                  <td>{r.period_label}</td>
                  <td>{formatNumber(r.standard_value)}</td>
                  <td>{formatNumber(r.dashboard_value)}</td>
                  <td
                    style={{
                      fontWeight: 600,
                      color: r.variance_amount !== 0 ? "#991b1b" : "#166534",
                    }}
                  >
                    {r.variance_amount > 0 ? "+" : ""}
                    {formatNumber(r.variance_amount)}
                  </td>
                  <td>{r.variance_percent}%</td>
                  <td>
                    <StatusBadge status={r.reconciliation_status} />
                  </td>
                  <td style={{ fontSize: 12.5, color: "#475569", maxWidth: 260 }}>{r.notes}</td>
                  <td>
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => handleDelete(r.id)}
                      title="Delete Record"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Reconciliation Modal */}
      <Modal
        isOpen={modalOpen}
        title="Add / Update Reconciliation Entry"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave}>
          <div className="form-grid">
            <div className="form-group">
              <label>Metric *</label>
              <select
                className="form-control"
                value={form.metric_id}
                onChange={(e) => setForm({ ...form, metric_id: Number(e.target.value) })}
              >
                {metrics.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.metric_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Dashboard *</label>
              <select
                className="form-control"
                value={form.dashboard_id}
                onChange={(e) => setForm({ ...form, dashboard_id: Number(e.target.value) })}
              >
                {dashboards.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.dashboard_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Reporting Period *</label>
              <input
                className="form-control"
                required
                value={form.period_label}
                onChange={(e) => setForm({ ...form, period_label: e.target.value })}
                placeholder="e.g. Q4 2026"
              />
            </div>
            <div className="form-group">
              <label>Standard Metric Value *</label>
              <input
                type="number"
                step="0.01"
                className="form-control"
                required
                value={form.standard_value}
                onChange={(e) => setForm({ ...form, standard_value: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Dashboard Reported Value *</label>
              <input
                type="number"
                step="0.01"
                className="form-control"
                required
                value={form.dashboard_value}
                onChange={(e) => setForm({ ...form, dashboard_value: e.target.value })}
              />
            </div>
            <div className="form-group full">
              <label>Reconciliation Notes</label>
              <input
                className="form-control"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Explain why the values match or diverge..."
              />
            </div>
          </div>
          <div className="modal-footer" style={{ padding: "14px 0 0", marginTop: 12 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save Reconciliation
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
