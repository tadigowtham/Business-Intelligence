import React, { useEffect, useState } from "react";
import { ArrowRight, Database, Table2, Calculator, MonitorSmartphone } from "lucide-react";
import { api } from "../services/api";
import StatusBadge from "../components/StatusBadge";

export default function DataLineagePage() {
  const [lineageList, setLineageList] = useState([]);
  const [selectedMetricId, setSelectedMetricId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadLineage = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.getLineage(selectedMetricId ? { metric_id: selectedMetricId } : {});
      setLineageList(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLineage();
  }, [selectedMetricId]);

  const [allMetricNames, setAllMetricNames] = useState([]);
  useEffect(() => {
    api
      .getMetrics()
      .then((rows) => setAllMetricNames(rows))
      .catch(() => {});
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Data Lineage</h2>
          <p>
            Visual flow tracing each business metric from its origin database and source table
            through the semantic calculation step to consuming BI dashboards.
          </p>
        </div>

        <select
          className="select-filter"
          value={selectedMetricId}
          onChange={(e) => setSelectedMetricId(e.target.value)}
        >
          <option value="">All Business Metrics</option>
          {allMetricNames.map((m) => (
            <option key={m.id} value={m.id}>
              {m.metric_name}
            </option>
          ))}
        </select>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="empty-state">Loading data lineage flows...</div>
      ) : lineageList.length === 0 ? (
        <div className="empty-state">No lineage records available.</div>
      ) : (
        lineageList.map((item) => (
          <div className="card" key={item.metric_id}>
            <div className="card-header">
              <div>
                <div className="card-title">
                  {item.metric_name}{" "}
                  <span className="badge badge-neutral" style={{ marginLeft: 8 }}>
                    {item.category}
                  </span>
                  <span className="badge badge-neutral" style={{ marginLeft: 6 }}>
                    {item.version}
                  </span>
                </div>
                <div className="card-subtitle">Metric Owner: {item.owner}</div>
              </div>
            </div>

            <div className="card-body">
              <div className="lineage-flow">
                {/* Stage 1: Database */}
                <div className="lineage-node db">
                  <div
                    className="lineage-node-tag"
                    style={{ display: "flex", alignItems: "center", gap: 5 }}
                  >
                    <Database size={12} /> Source Database
                  </div>
                  <div className="lineage-node-title">{item.stages.database}</div>
                  <div className="lineage-node-sub">Raw Enterprise System</div>
                </div>

                <div className="lineage-arrow">
                  <ArrowRight size={22} />
                </div>

                {/* Stage 2: Source Table */}
                <div className="lineage-node table">
                  <div
                    className="lineage-node-tag"
                    style={{ display: "flex", alignItems: "center", gap: 5 }}
                  >
                    <Table2 size={12} /> Source Table
                  </div>
                  <div className="lineage-node-title">{item.stages.source_table}</div>
                  <div className="lineage-node-sub">Canonical Warehouse Table</div>
                </div>

                <div className="lineage-arrow">
                  <ArrowRight size={22} />
                </div>

                {/* Stage 3: Semantic Calculation */}
                <div className="lineage-node calc">
                  <div
                    className="lineage-node-tag"
                    style={{ display: "flex", alignItems: "center", gap: 5 }}
                  >
                    <Calculator size={12} /> Semantic Layer Calculation
                  </div>
                  <div className="lineage-node-title">{item.stages.calculation.step_name}</div>
                  <div className="lineage-node-sub">
                    <span className="formula-chip" style={{ marginTop: 4 }}>
                      {item.stages.calculation.standard_formula}
                    </span>
                  </div>
                </div>

                <div className="lineage-arrow">
                  <ArrowRight size={22} />
                </div>

                {/* Stage 4: Consuming Dashboards */}
                <div className="lineage-targets">
                  <div
                    className="lineage-node-tag"
                    style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 2 }}
                  >
                    <MonitorSmartphone size={12} /> Consuming Dashboards (
                    {item.stages.dashboards.length})
                  </div>

                  {item.stages.dashboards.length === 0 ? (
                    <div className="lineage-target-card">
                      <span style={{ fontSize: 12.5, color: "#64748b" }}>
                        Not assigned to any dashboard yet
                      </span>
                    </div>
                  ) : (
                    item.stages.dashboards.map((d) => (
                      <div
                        key={d.dashboard_id}
                        className={`lineage-target-card ${
                          d.consistency_status === "Consistent" ? "consistent" : "inconsistent"
                        }`}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 8,
                            marginBottom: 4,
                          }}
                        >
                          <strong style={{ fontSize: 13.5 }}>{d.dashboard_name}</strong>
                          <StatusBadge status={d.consistency_status} />
                        </div>
                        <div style={{ fontSize: 11.5, color: "#64748b", marginBottom: 4 }}>
                          Table: <code>{d.source_table}</code> → {d.transformation_step}
                        </div>
                        <div>
                          <span
                            className={`formula-chip ${
                              d.consistency_status === "Inconsistent" ? "diff" : ""
                            }`}
                          >
                            {d.dashboard_formula}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
