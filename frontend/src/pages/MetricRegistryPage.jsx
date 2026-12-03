import React, { useEffect, useState } from "react";
import { Plus, Search, Pencil, Trash2, Eye } from "lucide-react";
import { api } from "../services/api";
import Modal from "../components/Modal";
import StatusBadge from "../components/StatusBadge";

const EMPTY_FORM = {
  metric_name: "",
  description: "",
  formula: "",
  category: "Financial",
  data_source: "",
  owner: "",
  version: "v1.0",
  created_date: new Date().toISOString().slice(0, 10),
};

const CATEGORIES = ["All", "Financial", "Marketing", "Sales", "Customer", "Operations"];

export default function MetricRegistryPage() {
  const [metrics, setMetrics] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [viewingMetric, setViewingMetric] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadMetrics = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.getMetrics({ search, category });
      setMetrics(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMetrics();
  }, [search, category]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, created_date: new Date().toISOString().slice(0, 10) });
    setModalOpen(true);
  };

  const openEditModal = (metric) => {
    setEditingId(metric.id);
    setForm({
      metric_name: metric.metric_name,
      description: metric.description,
      formula: metric.formula,
      category: metric.category,
      data_source: metric.data_source,
      owner: metric.owner,
      version: metric.version,
      created_date: metric.created_date,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (editingId) {
        await api.updateMetric(editingId, form);
        setFeedback(`Updated metric "${form.metric_name}" successfully.`);
      } else {
        await api.createMetric(form);
        setFeedback(`Added metric "${form.metric_name}" and registered it in the Semantic Layer.`);
      }
      setModalOpen(false);
      await loadMetrics();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (metric) => {
    if (!window.confirm(`Delete metric "${metric.metric_name}"? This also removes linked dashboard checks.`)) {
      return;
    }
    setError("");
    try {
      await api.deleteMetric(metric.id);
      setFeedback(`Deleted metric "${metric.metric_name}".`);
      await loadMetrics();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Metric Registry</h2>
          <p>Central catalog of business metrics with ownership, data sources, and baseline formulas.</p>
        </div>
        <button className="btn btn-primary" onClick={openCreateModal}>
          <Plus size={16} />
          Add New Metric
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

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search metrics by name, formula, owner, or source..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="select-filter"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              Category: {cat}
            </option>
          ))}
        </select>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Metric Name</th>
                <th>Formula</th>
                <th>Category</th>
                <th>Data Source</th>
                <th>Owner</th>
                <th>Version</th>
                <th>Created Date</th>
                <th>Alignment</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="empty-state">
                    Loading metrics...
                  </td>
                </tr>
              ) : metrics.length === 0 ? (
                <tr>
                  <td colSpan={9} className="empty-state">
                    No metrics found matching your criteria.
                  </td>
                </tr>
              ) : (
                metrics.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <strong>{m.metric_name}</strong>
                      <div style={{ fontSize: 12, color: "#64748b", maxWidth: 230 }}>
                        {m.description}
                      </div>
                    </td>
                    <td>
                      <span className="formula-chip">{m.formula}</span>
                    </td>
                    <td>
                      <span className="badge badge-neutral">{m.category}</span>
                    </td>
                    <td>{m.data_source}</td>
                    <td>{m.owner}</td>
                    <td>
                      <span className="badge badge-neutral">{m.version}</span>
                    </td>
                    <td>{m.created_date}</td>
                    <td>
                      {m.dashboard_count === 0 ? (
                        <StatusBadge status="Pending" />
                      ) : m.inconsistency_count > 0 ? (
                        <StatusBadge status="Inconsistent" />
                      ) : (
                        <StatusBadge status="Consistent" />
                      )}
                    </td>
                    <td>
                      <div className="actions-cell">
                        <button
                          className="btn btn-secondary btn-sm"
                          title="View Details"
                          onClick={() => setViewingMetric(m)}
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          title="Edit Metric"
                          onClick={() => openEditModal(m)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          title="Delete Metric"
                          onClick={() => handleDelete(m)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        title={editingId ? "Edit Business Metric" : "Register New Business Metric"}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-group">
              <label>Metric Name *</label>
              <input
                className="form-control"
                required
                value={form.metric_name}
                onChange={(e) => setForm({ ...form, metric_name: e.target.value })}
                placeholder="e.g. Revenue"
              />
            </div>
            <div className="form-group">
              <label>Category *</label>
              <select
                className="form-control"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {CATEGORIES.filter((c) => c !== "All").map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group full">
              <label>Metric Formula *</label>
              <input
                className="form-control"
                required
                value={form.formula}
                onChange={(e) => setForm({ ...form, formula: e.target.value })}
                placeholder="e.g. Sales - Discounts - Returns"
              />
            </div>
            <div className="form-group full">
              <label>Metric Description *</label>
              <textarea
                className="form-control"
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Explain what this metric measures and its business scope."
              />
            </div>
            <div className="form-group">
              <label>Data Source *</label>
              <input
                className="form-control"
                required
                value={form.data_source}
                onChange={(e) => setForm({ ...form, data_source: e.target.value })}
                placeholder="e.g. ERP Sales DB"
              />
            </div>
            <div className="form-group">
              <label>Owner *</label>
              <input
                className="form-control"
                required
                value={form.owner}
                onChange={(e) => setForm({ ...form, owner: e.target.value })}
                placeholder="e.g. Ananya Sharma"
              />
            </div>
            <div className="form-group">
              <label>Version</label>
              <input
                className="form-control"
                value={form.version}
                onChange={(e) => setForm({ ...form, version: e.target.value })}
                placeholder="v1.0"
              />
            </div>
            <div className="form-group">
              <label>Created Date</label>
              <input
                type="date"
                className="form-control"
                value={form.created_date}
                onChange={(e) => setForm({ ...form, created_date: e.target.value })}
              />
            </div>
          </div>
          <div className="modal-footer" style={{ padding: "14px 0 0", marginTop: 12 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : editingId ? "Save Changes" : "Create Metric"}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Detail Modal */}
      <Modal
        isOpen={Boolean(viewingMetric)}
        title={viewingMetric ? `${viewingMetric.metric_name} — Details` : ""}
        onClose={() => setViewingMetric(null)}
        footer={
          <button className="btn btn-secondary" onClick={() => setViewingMetric(null)}>
            Close
          </button>
        }
      >
        {viewingMetric && (
          <div style={{ display: "grid", gap: 12, fontSize: 14 }}>
            <div>
              <strong>Description:</strong>
              <p style={{ color: "#475569", marginTop: 3 }}>{viewingMetric.description}</p>
            </div>
            <div>
              <strong>Formula:</strong>{" "}
              <span className="formula-chip">{viewingMetric.formula}</span>
            </div>
            <div>
              <strong>Category:</strong> {viewingMetric.category}
            </div>
            <div>
              <strong>Data Source:</strong> {viewingMetric.data_source}
            </div>
            <div>
              <strong>Owner:</strong> {viewingMetric.owner}
            </div>
            <div>
              <strong>Version:</strong> {viewingMetric.version}
            </div>
            <div>
              <strong>Created Date:</strong> {viewingMetric.created_date}
            </div>
            <div>
              <strong>Assigned Dashboards:</strong> {viewingMetric.dashboard_count}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
