import React, { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Search, AlertTriangle } from "lucide-react";
import { api } from "../services/api";
import StatusBadge from "../components/StatusBadge";

export default function DiscrepancyReportsPage() {
  const [data, setData] = useState({
    total_discrepancies: 0,
    discrepancies: [],
    by_dashboard: [],
  });
  const [dashboards, setDashboards] = useState([]);
  const [dashboardFilter, setDashboardFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDiscrepancies = async () => {
    setLoading(true);
    setError("");
    try {
      const [rep, dashList] = await Promise.all([
        api.getDiscrepancies({ dashboard_id: dashboardFilter, search }),
        api.getDashboards(),
      ]);
      setData(rep);
      setDashboards(dashList);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDiscrepancies();
  }, [dashboardFilter, search]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Discrepancy Reports</h2>
          <p>
            Detailed breakdown of every dashboard formula that diverges from the centralized
            semantic layer definition.
          </p>
        </div>
        <span className="badge badge-inconsistent" style={{ fontSize: 13.5, padding: "7px 14px" }}>
          <AlertTriangle size={15} />
          {data.total_discrepancies} Active Discrepancies
        </span>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {/* Chart: Discrepancies by Dashboard */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Inconsistent Metric Definitions per Dashboard</div>
            <div className="card-subtitle">
              Highlights which BI dashboards require formula standardization
            </div>
          </div>
        </div>
        <div className="card-body" style={{ height: 240 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.by_dashboard} margin={{ top: 10, right: 20, left: -10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="dashboard_name" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar
                dataKey="discrepancy_count"
                name="Inconsistent Metrics"
                fill="#dc2626"
                radius={[5, 5, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search discrepancies by metric, difference, or explanation..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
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
      </div>

      {/* Discrepancy Table */}
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Metric Name</th>
                <th>Dashboard</th>
                <th>Standard Formula</th>
                <th>Dashboard Formula</th>
                <th>Difference Found</th>
                <th>Why It Differs (Explanation)</th>
                <th>Consistency Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="empty-state">
                    Loading discrepancy report...
                  </td>
                </tr>
              ) : data.discrepancies.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-state">
                    All checked dashboard definitions match the semantic layer!
                  </td>
                </tr>
              ) : (
                data.discrepancies.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.metric_name}</strong>
                      <div style={{ fontSize: 12, color: "#64748b" }}>
                        Owner: {item.metric_owner}
                      </div>
                    </td>
                    <td>
                      <strong>{item.dashboard_name}</strong>
                      <div style={{ fontSize: 12, color: "#64748b" }}>{item.department}</div>
                    </td>
                    <td>
                      <span className="formula-chip">{item.standard_formula}</span>
                    </td>
                    <td>
                      <span className="formula-chip diff">{item.dashboard_formula}</span>
                    </td>
                    <td style={{ fontWeight: 600, color: "#991b1b" }}>{item.difference_found}</td>
                    <td style={{ maxWidth: 320, color: "#334155", fontSize: 13 }}>
                      {item.explanation}
                    </td>
                    <td>
                      <StatusBadge status={item.status} />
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
