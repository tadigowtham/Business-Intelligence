import React, { useEffect, useState } from "react";
import { Search, Pencil, History, Plus } from "lucide-react";
import { api } from "../services/api";
import Modal from "../components/Modal";
import StatusBadge from "../components/StatusBadge";

export default function SemanticLayerPage() {
  const [definitions, setDefinitions] = useState([]);
  const [metrics, setMetrics] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [editModal, setEditModal] = useState(false);
  const [createModal, setCreateModal] = useState(false);
  const [selectedDef, setSelectedDef] = useState(null);
  const [editForm, setEditForm] = useState({
    standard_formula: "",
    business_rule: "",
    data_source_table: "",
    calculation_step: "",
    version: "",
    owner: "",
    status: "Active",
    change_summary: "",
  });

  const [createForm, setCreateForm] = useState({
    metric_id: "",
    standard_formula: "",
    business_rule: "",
    data_source_table: "",
    calculation_step: "",
    version: "v1.0",
    owner: "",
    status: "Active",
  });

  const [versionsModal, setVersionsModal] = useState(false);
  const [versionsList, setVersionsList] = useState([]);
  const [versionsTitle, setVersionsTitle] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [defs, allMetrics] = await Promise.all([
        api.getSemanticDefinitions({ search }),
        api.getMetrics(),
      ]);
      setDefinitions(defs);
      setMetrics(allMetrics);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search]);

  const openEditModal = (def) => {
    setSelectedDef(def);
    setEditForm({
      standard_formula: def.standard_formula,
      business_rule: def.business_rule || "",
      data_source_table: def.data_source_table,
      calculation_step: def.calculation_step,
      version: def.version,
      owner: def.owner,
      status: def.status,
      change_summary: "",
    });
    setEditModal(true);
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.updateSemanticDefinition(selectedDef.id, editForm);
      setEditModal(false);
      setFeedback(
        `Updated standard definition for "${selectedDef.metric_name}". New version logged & consistency checks refreshed.`
      );
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.createSemanticDefinition(createForm);
      setCreateModal(false);
      setFeedback("Created standard semantic definition and logged initial version.");
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const openVersions = async (def) => {
    setVersionsTitle(def.metric_name);
    setVersionsModal(true);
    try {
      const history = await api.getDefinitionVersions(def.id);
      setVersionsList(history);
    } catch (err) {
      setError(err.message);
    }
  };

  const definedMetricIds = new Set(definitions.map((d) => d.metric_id));
  const undefinedMetrics = metrics.filter((m) => !definedMetricIds.has(m.id));

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Semantic Layer Management</h2>
          <p>
            Single source of truth for canonical metric formulas. Updating a standard formula
            records a new version and automatically re-validates all dashboards.
          </p>
        </div>
        {undefinedMetrics.length > 0 && (
          <button
            className="btn btn-primary"
            onClick={() => {
              const first = undefinedMetrics[0];
              setCreateForm({
                metric_id: first.id,
                standard_formula: first.formula,
                business_rule: first.description,
                data_source_table: `${first.metric_name.toLowerCase().replace(/\s+/g, "_")}_table`,
                calculation_step: `${first.metric_name} Calculation`,
                version: first.version || "v1.0",
                owner: first.owner,
                status: "Active",
              });
              setCreateModal(true);
            }}
          >
            <Plus size={16} />
            Add Standard Definition
          </button>
        )}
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
            placeholder="Search standard definitions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Metric</th>
                <th>Standard Formula</th>
                <th>Normalized Form</th>
                <th>Source Table & Step</th>
                <th>Version</th>
                <th>Owner</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="empty-state">
                    Loading semantic layer definitions...
                  </td>
                </tr>
              ) : definitions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="empty-state">
                    No semantic definitions found.
                  </td>
                </tr>
              ) : (
                definitions.map((def) => (
                  <tr key={def.id}>
                    <td>
                      <strong>{def.metric_name}</strong>
                      <div style={{ fontSize: 12, color: "#64748b", maxWidth: 240 }}>
                        {def.business_rule}
                      </div>
                    </td>
                    <td>
                      <span className="formula-chip">{def.standard_formula}</span>
                    </td>
                    <td>
                      <code style={{ fontSize: 12, color: "#475569" }}>{def.normalized_formula}</code>
                    </td>
                    <td>
                      <div style={{ fontSize: 12.5 }}>
                        <strong>{def.data_source_table}</strong>
                      </div>
                      <div style={{ fontSize: 12, color: "#64748b" }}>{def.calculation_step}</div>
                    </td>
                    <td>
                      <span className="badge badge-neutral">
                        {def.version} ({def.version_count} rev)
                      </span>
                    </td>
                    <td>{def.owner}</td>
                    <td>
                      <StatusBadge status={def.status} />
                    </td>
                    <td>
                      <div className="actions-cell">
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => openEditModal(def)}
                          title="Edit Standard Formula"
                        >
                          <Pencil size={14} />
                          Edit
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => openVersions(def)}
                          title="View Version History"
                        >
                          <History size={14} />
                          Versions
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

      {/* Edit Standard Definition Modal */}
      <Modal
        isOpen={editModal}
        title={selectedDef ? `Edit Standard Definition — ${selectedDef.metric_name}` : ""}
        onClose={() => setEditModal(false)}
      >
        <form onSubmit={handleUpdate}>
          <div className="form-grid">
            <div className="form-group full">
              <label>Standard Formula *</label>
              <input
                className="form-control"
                required
                value={editForm.standard_formula}
                onChange={(e) => setEditForm({ ...editForm, standard_formula: e.target.value })}
              />
            </div>
            <div className="form-group full">
              <label>Business Rule / Governance Notes</label>
              <textarea
                className="form-control"
                value={editForm.business_rule}
                onChange={(e) => setEditForm({ ...editForm, business_rule: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Canonical Source Table *</label>
              <input
                className="form-control"
                required
                value={editForm.data_source_table}
                onChange={(e) => setEditForm({ ...editForm, data_source_table: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Calculation Step *</label>
              <input
                className="form-control"
                required
                value={editForm.calculation_step}
                onChange={(e) => setEditForm({ ...editForm, calculation_step: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Version (auto-bumps if formula changes)</label>
              <input
                className="form-control"
                value={editForm.version}
                onChange={(e) => setEditForm({ ...editForm, version: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Owner *</label>
              <input
                className="form-control"
                required
                value={editForm.owner}
                onChange={(e) => setEditForm({ ...editForm, owner: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Status</label>
              <select
                className="form-control"
                value={editForm.status}
                onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
              >
                <option value="Active">Active</option>
                <option value="Draft">Draft</option>
                <option value="Deprecated">Deprecated</option>
              </select>
            </div>
            <div className="form-group full">
              <label>Version Change Summary</label>
              <input
                className="form-control"
                value={editForm.change_summary}
                onChange={(e) => setEditForm({ ...editForm, change_summary: e.target.value })}
                placeholder="Describe why this standard formula changed..."
              />
            </div>
          </div>
          <div className="modal-footer" style={{ padding: "14px 0 0", marginTop: 12 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setEditModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save & Re-check Consistency
            </button>
          </div>
        </form>
      </Modal>

      {/* Create Standard Definition Modal */}
      <Modal
        isOpen={createModal}
        title="Add Standard Semantic Definition"
        onClose={() => setCreateModal(false)}
      >
        <form onSubmit={handleCreate}>
          <div className="form-grid">
            <div className="form-group full">
              <label>Metric *</label>
              <select
                className="form-control"
                value={createForm.metric_id}
                onChange={(e) => setCreateForm({ ...createForm, metric_id: Number(e.target.value) })}
              >
                {undefinedMetrics.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.metric_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group full">
              <label>Standard Formula *</label>
              <input
                className="form-control"
                required
                value={createForm.standard_formula}
                onChange={(e) => setCreateForm({ ...createForm, standard_formula: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Source Table *</label>
              <input
                className="form-control"
                required
                value={createForm.data_source_table}
                onChange={(e) => setCreateForm({ ...createForm, data_source_table: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Calculation Step *</label>
              <input
                className="form-control"
                required
                value={createForm.calculation_step}
                onChange={(e) => setCreateForm({ ...createForm, calculation_step: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Owner *</label>
              <input
                className="form-control"
                required
                value={createForm.owner}
                onChange={(e) => setCreateForm({ ...createForm, owner: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Version</label>
              <input
                className="form-control"
                value={createForm.version}
                onChange={(e) => setCreateForm({ ...createForm, version: e.target.value })}
              />
            </div>
          </div>
          <div className="modal-footer" style={{ padding: "14px 0 0", marginTop: 12 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Create Standard Definition
            </button>
          </div>
        </form>
      </Modal>

      {/* Version History Modal */}
      <Modal
        isOpen={versionsModal}
        title={`Version History — ${versionsTitle}`}
        onClose={() => setVersionsModal(false)}
        footer={
          <button className="btn btn-secondary" onClick={() => setVersionsModal(false)}>
            Close
          </button>
        }
      >
        {versionsList.length === 0 ? (
          <div className="empty-state">No version records found.</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {versionsList.map((v) => (
              <div
                key={v.id}
                style={{
                  border: "1px solid #e2e8f0",
                  borderRadius: 10,
                  padding: "12px 14px",
                  background: "#f8fafc",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                  <span className="badge badge-neutral">{v.version}</span>
                  <span style={{ fontSize: 12, color: "#64748b" }}>{v.changed_at}</span>
                </div>
                <div style={{ marginBottom: 6 }}>
                  <span className="formula-chip">{v.formula}</span>
                </div>
                <div style={{ fontSize: 13, color: "#334155" }}>{v.change_summary}</div>
                <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
                  Updated by: {v.changed_by}
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
