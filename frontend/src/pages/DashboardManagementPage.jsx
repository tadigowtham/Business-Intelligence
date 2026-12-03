import React, { useEffect, useState } from "react";
import { Plus, Link2, Trash2 } from "lucide-react";
import { api } from "../services/api";
import Modal from "../components/Modal";
import StatusBadge from "../components/StatusBadge";

export default function DashboardManagementPage() {
  const [dashboards, setDashboards] = useState([]);
  const [metrics, setMetrics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [createDashOpen, setCreateDashOpen] = useState(false);
  const [dashForm, setDashForm] = useState({
    dashboard_name: "",
    department: "Sales",
    description: "",
    owner: "",
    refresh_frequency: "Daily",
  });

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [activeDashboard, setActiveDashboard] = useState(null);
  const [assignForm, setAssignForm] = useState({
    metric_id: "",
    dashboard_formula: "",
    source_table: "",
    transformation_step: "",
  });

  const loadAll = async () => {
    setLoading(true);
    setError("");
    try {
      const [dashData, metricData] = await Promise.all([api.getDashboards(), api.getMetrics()]);
      setDashboards(dashData);
      setMetrics(metricData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateDashboard = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.createDashboard(dashForm);
      setCreateDashOpen(false);
      setDashForm({
        dashboard_name: "",
        department: "Sales",
        description: "",
        owner: "",
        refresh_frequency: "Daily",
      });
      setFeedback(`Created "${dashForm.dashboard_name}" successfully.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteDashboard = async (dash) => {
    if (!window.confirm(`Delete "${dash.dashboard_name}" and its metric assignments?`)) return;
    try {
      await api.deleteDashboard(dash.id);
      setFeedback(`Deleted dashboard "${dash.dashboard_name}".`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const openAssignModal = (dash, existingAssignment = null) => {
    setActiveDashboard(dash);
    if (existingAssignment) {
      setAssignForm({
        metric_id: existingAssignment.metric_id,
        dashboard_formula: existingAssignment.dashboard_formula,
        source_table: existingAssignment.source_table,
        transformation_step: existingAssignment.transformation_step,
      });
    } else {
      const firstMetric = metrics[0];
      setAssignForm({
        metric_id: firstMetric ? firstMetric.id : "",
        dashboard_formula: firstMetric ? firstMetric.standard_formula || firstMetric.formula : "",
        source_table: "",
        transformation_step: "",
      });
    }
    setAssignModalOpen(true);
  };

  const handleMetricSelectChange = (metricIdValue) => {
    const chosen = metrics.find((m) => m.id === Number(metricIdValue));
    setAssignForm((prev) => ({
      ...prev,
      metric_id: Number(metricIdValue),
      dashboard_formula: chosen ? chosen.standard_formula || chosen.formula : prev.dashboard_formula,
    }));
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const res = await api.assignDashboardMetric(activeDashboard.id, assignForm);
      setAssignModalOpen(false);
      const status = res.consistency_result?.status || "Checked";
      setFeedback(
        `Assigned metric to ${activeDashboard.dashboard_name}. Consistency check result: ${status}.`
      );
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRemoveMetric = async (dashboardId, metricId, metricName) => {
    if (!window.confirm(`Remove "${metricName}" from this dashboard?`)) return;
    try {
      await api.removeDashboardMetric(dashboardId, metricId);
      setFeedback(`Removed "${metricName}" from dashboard.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Dashboard Management</h2>
          <p>
            Manage department BI dashboards and assign or edit the metric formulas used inside each
            dashboard.
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setCreateDashOpen(true)}>
          <Plus size={16} />
          Add Dashboard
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

      {loading ? (
        <div className="empty-state">Loading dashboards...</div>
      ) : (
        <div className="dashboard-cards-grid">
          {dashboards.map((dash) => (
            <div className="dash-card" key={dash.id}>
              <div className="dash-card-header">
                <div>
                  <h3 style={{ fontSize: 16.5, fontWeight: 700 }}>{dash.dashboard_name}</h3>
                  <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 2 }}>
                    {dash.department} • Owner: {dash.owner} • {dash.refresh_frequency}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => openAssignModal(dash)}
                    title="Assign Metric"
                  >
                    <Link2 size={14} />
                    Assign
                  </button>
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDeleteDashboard(dash)}
                    title="Delete Dashboard"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className="dash-card-body">
                {dash.description && (
                  <p style={{ fontSize: 13, color: "#475569", marginBottom: 12 }}>{dash.description}</p>
                )}

                <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
                  <span className="badge badge-neutral">{dash.metric_count} Metrics</span>
                  <span className="badge badge-consistent">{dash.consistent_count} Consistent</span>
                  {dash.inconsistent_count > 0 && (
                    <span className="badge badge-inconsistent">
                      {dash.inconsistent_count} Inconsistent
                    </span>
                  )}
                </div>

                {(dash.assigned_metrics || []).length === 0 ? (
                  <div style={{ fontSize: 13, color: "#64748b", padding: "10px 0" }}>
                    No metrics assigned yet. Click "Assign" to link a metric.
                  </div>
                ) : (
                  dash.assigned_metrics.map((m) => (
                    <div className="dash-metric-row" key={m.id}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 13.5 }}>{m.metric_name}</div>
                        <div style={{ marginTop: 4 }}>
                          <span
                            className={`formula-chip ${
                              m.consistency_status === "Inconsistent" ? "diff" : ""
                            }`}
                          >
                            {m.dashboard_formula}
                          </span>
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                        <StatusBadge status={m.consistency_status} />
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => openAssignModal(dash, m)}
                          title="Edit Dashboard Formula"
                        >
                          Edit
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => handleRemoveMetric(dash.id, m.metric_id, m.metric_name)}
                          title="Remove from Dashboard"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Dashboard Modal */}
      <Modal
        isOpen={createDashOpen}
        title="Add New Business Dashboard"
        onClose={() => setCreateDashOpen(false)}
      >
        <form onSubmit={handleCreateDashboard}>
          <div className="form-grid">
            <div className="form-group">
              <label>Dashboard Name *</label>
              <input
                className="form-control"
                required
                value={dashForm.dashboard_name}
                onChange={(e) => setDashForm({ ...dashForm, dashboard_name: e.target.value })}
                placeholder="e.g. Executive KPI Dashboard"
              />
            </div>
            <div className="form-group">
              <label>Department *</label>
              <input
                className="form-control"
                required
                value={dashForm.department}
                onChange={(e) => setDashForm({ ...dashForm, department: e.target.value })}
                placeholder="e.g. Executive"
              />
            </div>
            <div className="form-group">
              <label>Owner *</label>
              <input
                className="form-control"
                required
                value={dashForm.owner}
                onChange={(e) => setDashForm({ ...dashForm, owner: e.target.value })}
                placeholder="e.g. Neha Kapoor"
              />
            </div>
            <div className="form-group">
              <label>Refresh Frequency</label>
              <select
                className="form-control"
                value={dashForm.refresh_frequency}
                onChange={(e) => setDashForm({ ...dashForm, refresh_frequency: e.target.value })}
              >
                <option value="Real-time">Real-time</option>
                <option value="Hourly">Hourly</option>
                <option value="Daily">Daily</option>
                <option value="Weekly">Weekly</option>
              </select>
            </div>
            <div className="form-group full">
              <label>Description</label>
              <textarea
                className="form-control"
                value={dashForm.description}
                onChange={(e) => setDashForm({ ...dashForm, description: e.target.value })}
                placeholder="Purpose and audience of this dashboard..."
              />
            </div>
          </div>
          <div className="modal-footer" style={{ padding: "14px 0 0", marginTop: 12 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateDashOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Create Dashboard
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign / Edit Metric Modal */}
      <Modal
        isOpen={assignModalOpen}
        title={activeDashboard ? `Assign Metric — ${activeDashboard.dashboard_name}` : ""}
        onClose={() => setAssignModalOpen(false)}
      >
        <form onSubmit={handleAssignSubmit}>
          <div className="form-group">
            <label>Select Business Metric *</label>
            <select
              className="form-control"
              value={assignForm.metric_id}
              onChange={(e) => handleMetricSelectChange(e.target.value)}
            >
              {metrics.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.metric_name} (Standard: {m.standard_formula || m.formula})
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Dashboard Formula *</label>
            <input
              className="form-control"
              required
              value={assignForm.dashboard_formula}
              onChange={(e) => setAssignForm({ ...assignForm, dashboard_formula: e.target.value })}
              placeholder="e.g. Sales - Discounts"
            />
            <span style={{ fontSize: 12, color: "#64748b" }}>
              Enter the exact calculation used on this dashboard to test consistency against the
              semantic layer.
            </span>
          </div>
          <div className="form-grid">
            <div className="form-group">
              <label>Source Table</label>
              <input
                className="form-control"
                value={assignForm.source_table}
                onChange={(e) => setAssignForm({ ...assignForm, source_table: e.target.value })}
                placeholder="e.g. finance_ar_summary"
              />
            </div>
            <div className="form-group">
              <label>Transformation Step</label>
              <input
                className="form-control"
                value={assignForm.transformation_step}
                onChange={(e) =>
                  setAssignForm({ ...assignForm, transformation_step: e.target.value })
                }
                placeholder="e.g. AR Revenue Recognition"
              />
            </div>
          </div>
          <div className="modal-footer" style={{ padding: "14px 0 0", marginTop: 12 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setAssignModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save & Check Consistency
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
