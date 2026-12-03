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
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from "recharts";
import {
  Database,
  CheckCircle2,
  AlertTriangle,
  MonitorSmartphone,
  Percent,
  RefreshCw,
} from "lucide-react";
import { api } from "../services/api";
import StatCard from "../components/StatCard";
import StatusBadge from "../components/StatusBadge";

const PIE_COLORS = ["#16a34a", "#dc2626"];

export default function OverviewPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.getOverviewStats();
      setStats(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading && !stats) {
    return <div className="empty-state">Loading semantic layer analytics...</div>;
  }

  if (error && !stats) {
    return (
      <div className="alert alert-error">
        <span>Unable to load overview data: {error}</span>
        <button className="btn btn-secondary btn-sm" onClick={loadData}>
          Retry
        </button>
      </div>
    );
  }

  const summary = stats?.summary || {};
  const byDashboard = stats?.by_dashboard || [];
  const recentChecks = stats?.recent_checks || [];
  const trendData = stats?.reconciliation_trend || [];

  const pieData = [
    { name: "Consistent", value: summary.consistent_checks || 0 },
    { name: "Inconsistent", value: summary.inconsistent_checks || 0 },
  ];

  const filteredChecks = recentChecks.filter((row) => {
    const q = search.toLowerCase();
    return (
      !q ||
      row.metric_name.toLowerCase().includes(q) ||
      row.dashboard_name.toLowerCase().includes(q) ||
      row.status.toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Executive Consistency Overview</h2>
          <p>
            Monitoring metric formula alignment across {summary.total_dashboards || 0} business dashboards
            and {summary.total_metrics || 0} governed enterprise metrics.
          </p>
        </div>
        <button className="btn btn-secondary" onClick={loadData} disabled={loading}>
          <RefreshCw size={15} />
          Refresh Data
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {/* Module 1 Summary Cards */}
      <div className="kpi-grid">
        <StatCard
          label="Total Metrics"
          value={summary.total_metrics ?? 0}
          note={`${summary.total_checks ?? 0} dashboard assignments`}
          icon={Database}
          tone="blue"
        />
        <StatCard
          label="Consistent Metrics"
          value={summary.consistent_metrics ?? 0}
          note={`${summary.consistent_checks ?? 0} consistent checks`}
          icon={CheckCircle2}
          tone="green"
        />
        <StatCard
          label="Inconsistent Metrics"
          value={summary.inconsistent_metrics ?? 0}
          note={`${summary.inconsistent_checks ?? 0} formula mismatches`}
          icon={AlertTriangle}
          tone="red"
        />
        <StatCard
          label="Total Dashboards"
          value={summary.total_dashboards ?? 0}
          note="Sales, Finance, Marketing, Ops"
          icon={MonitorSmartphone}
          tone="indigo"
        />
        <StatCard
          label="Consistency Percentage"
          value={`${summary.consistency_percentage ?? 0}%`}
          note="Across all dashboard formulas"
          icon={Percent}
          tone="amber"
        />
      </div>

      {/* Charts Row */}
      <div className="charts-grid">
        <div className="card col-7">
          <div className="card-header">
            <div>
              <div className="card-title">Consistent vs. Inconsistent Formulas by Dashboard</div>
              <div className="card-subtitle">Comparison of assigned metric definitions per BI dashboard</div>
            </div>
          </div>
          <div className="card-body" style={{ height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byDashboard} margin={{ top: 10, right: 16, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="dashboard_name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="consistent_count" name="Consistent" fill="#16a34a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="inconsistent_count" name="Inconsistent" fill="#dc2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card col-5">
          <div className="card-header">
            <div>
              <div className="card-title">Overall Formula Consistency Split</div>
              <div className="card-subtitle">Share of aligned vs. divergent metric definitions</div>
            </div>
          </div>
          <div className="card-body" style={{ height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="48%"
                  innerRadius={58}
                  outerRadius={92}
                  paddingAngle={4}
                  dataKey="value"
                  label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                >
                  {pieData.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card col-12">
          <div className="card-header">
            <div>
              <div className="card-title">Quarterly Reconciliation Match Rate Trend</div>
              <div className="card-subtitle">
                Tracks numerical agreement (%) and average variance (%) across reporting periods
              </div>
            </div>
          </div>
          <div className="card-body" style={{ height: 270 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData} margin={{ top: 10, right: 24, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="period_label" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="match_rate"
                  name="Match Rate (%)"
                  stroke="#2563eb"
                  strokeWidth={3}
                  dot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="avg_abs_variance_pct"
                  name="Avg Variance (%)"
                  stroke="#f59e0b"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Metric Comparison Table */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Metric Consistency Snapshot</div>
            <div className="card-subtitle">Latest semantic layer comparison results across dashboards</div>
          </div>
          <div className="search-box" style={{ minWidth: 240 }}>
            <input
              type="text"
              placeholder="Filter by metric or dashboard..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ paddingLeft: 12 }}
            />
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Metric</th>
                <th>Dashboard</th>
                <th>Standard Formula</th>
                <th>Dashboard Formula</th>
                <th>Difference</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredChecks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="empty-state">
                    No matching metric checks found.
                  </td>
                </tr>
              ) : (
                filteredChecks.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.metric_name}</strong>
                      <div style={{ fontSize: 11.5, color: "#64748b" }}>{row.category}</div>
                    </td>
                    <td>{row.dashboard_name}</td>
                    <td>
                      <span className="formula-chip">{row.standard_formula}</span>
                    </td>
                    <td>
                      <span className={`formula-chip ${row.status === "Inconsistent" ? "diff" : ""}`}>
                        {row.dashboard_formula}
                      </span>
                    </td>
                    <td style={{ color: row.status === "Inconsistent" ? "#991b1b" : "#64748b" }}>
                      {row.difference_found}
                    </td>
                    <td>
                      <StatusBadge status={row.status} />
                    </td>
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
