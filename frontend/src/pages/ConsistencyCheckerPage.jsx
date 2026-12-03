import React, { useEffect, useState } from "react";
import { Play, Search, FlaskConical } from "lucide-react";
import { api } from "../services/api";
import StatusBadge from "../components/StatusBadge";

export default function ConsistencyCheckerPage() {
  const [results, setResults] = useState([]);
  const [dashboards, setDashboards] = useState([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [dashboardFilter, setDashboardFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Interactive Sandbox Checker
  const [previewForm, setPreviewForm] = useState({
    metric_name: "Revenue",
    dashboard_name: "Finance Dashboard",
    standard_formula: "Sales - Discounts - Returns",
    dashboard_formula: "Sales - Discounts",
  });
  const [previewResult, setPreviewResult] = useState(null);

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [rows, dashList] = await Promise.all([
        api.getConsistencyResults({
          status: statusFilter,
          dashboard_id: dashboardFilter,
          search,
        }),
        api.getDashboards(),
      ]);
      setResults(rows);
      setDashboards(dashList);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter, dashboardFilter, search]);

  const handleRunFullCheck = async () => {
    setChecking(true);
    setError("");
    try {
      const res = await api.runConsistencyCheck({});
      setFeedback(
        `Checked ${res.total_checked} metric-dashboard formulas: ${res.consistent_count} Consistent, ${res.inconsistent_count} Inconsistent.`
      );
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setChecking(false);
    }
  };

  const handlePreviewTest = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const res = await api.runConsistencyCheck({ ...previewForm, preview: true });
      setPreviewResult(res);
    } catch (err) {
      setError(err.message);
    }
  };

  const consistentCount = results.filter((r) => r.status === "Consistent").length;
  const inconsistentCount = results.filter((r) => r.status === "Inconsistent").length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Metric Consistency Checker</h2>
          <p>
            Compares normalized semantic layer formulas against every dashboard implementation using
            rule-based token matching.
          </p>
        </div>
        <button className="btn btn-primary" onClick={handleRunFullCheck} disabled={checking}>
          <Play size={16} />
          {checking ? "Running Check..." : "Run Consistency Check"}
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

      {/* Interactive Rule-Based Formula Tester */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <FlaskConical size={17} color="#2563eb" />
              Interactive Formula Comparison Tester
            </div>
            <div className="card-subtitle">
              Test rule-based normalization and difference detection on any pair of formulas
            </div>
          </div>
        </div>
        <div className="card-body">
          <form onSubmit={handlePreviewTest}>
            <div className="form-grid">
              <div className="form-group">
                <label>Metric Name</label>
                <input
                  className="form-control"
                  value={previewForm.metric_name}
                  onChange={(e) => setPreviewForm({ ...previewForm, metric_name: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Dashboard Name</label>
                <input
                  className="form-control"
                  value={previewForm.dashboard_name}
                  onChange={(e) =>
                    setPreviewForm({ ...previewForm, dashboard_name: e.target.value })
                  }
                />
              </div>
              <div className="form-group">
                <label>Standard Formula (Semantic Layer)</label>
                <input
                  className="form-control"
                  value={previewForm.standard_formula}
                  onChange={(e) =>
                    setPreviewForm({ ...previewForm, standard_formula: e.target.value })
                  }
                />
              </div>
              <div className="form-group">
                <label>Dashboard Formula</label>
                <input
                  className="form-control"
                  value={previewForm.dashboard_formula}
                  onChange={(e) =>
                    setPreviewForm({ ...previewForm, dashboard_formula: e.target.value })
                  }
                />
              </div>
            </div>
            <button type="submit" className="btn btn-secondary">
              Compare Formulas
            </button>
          </form>

          {previewResult && (
            <div
              style={{
                marginTop: 16,
                padding: "14px 16px",
                borderRadius: 10,
                border: "1px solid #cbd5e1",
                background: previewResult.status === "Consistent" ? "#f0fdf4" : "#fef2f2",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <StatusBadge status={previewResult.status} />
                <strong>Difference: {previewResult.difference_found}</strong>
              </div>
              <div style={{ fontSize: 13.5, color: "#334155", marginBottom: 6 }}>
                {previewResult.explanation}
              </div>
              <div style={{ fontSize: 12, color: "#64748b" }}>
                Normalized Standard: <code>{previewResult.normalized_standard}</code> | Normalized
                Dashboard: <code>{previewResult.normalized_dashboard}</code>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search metric, dashboard, or formula..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="select-filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="All">Status: All ({results.length})</option>
          <option value="Consistent">Consistent</option>
          <option value="Inconsistent">Inconsistent</option>
        </select>

        <select
          className="select-filter"
          value={dashboardFilter}
          onChange={(e) => setDashboardFilter(e.target.value)}
        >
          <option value="">All Dashboards</option>
          {dashboards.map((d) => (
            <option key={d.id} value={d.id}>
              {d.dashboard_name}
            </option>
          ))}
        </select>

        <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
          <span className="badge badge-consistent">{consistentCount} Consistent</span>
          <span className="badge badge-inconsistent">{inconsistentCount} Inconsistent</span>
        </div>
      </div>

      {/* Results Table */}
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Metric</th>
                <th>Dashboard</th>
                <th>Standard Formula</th>
                <th>Dashboard Formula</th>
                <th>Status</th>
                <th>Difference Found</th>
                <th>Last Checked</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="empty-state">
                    Loading consistency results...
                  </td>
                </tr>
              ) : results.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-state">
                    No consistency results match your filter.
                  </td>
                </tr>
              ) : (
                results.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.metric_name}</strong>
                      <div style={{ fontSize: 11.5, color: "#64748b" }}>
                        {r.category} • {r.semantic_version}
                      </div>
                    </td>
                    <td>{r.dashboard_name}</td>
                    <td>
                      <span className="formula-chip">{r.standard_formula}</span>
                    </td>
                    <td>
                      <span className={`formula-chip ${r.status === "Inconsistent" ? "diff" : ""}`}>
                        {r.dashboard_formula}
                      </span>
                    </td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td style={{ color: r.status === "Inconsistent" ? "#991b1b" : "#475569" }}>
                      {r.difference_found}
                    </td>
                    <td style={{ fontSize: 12.5, color: "#64748b" }}>{r.checked_at}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
