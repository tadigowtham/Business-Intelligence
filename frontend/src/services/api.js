const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || data.message || `Request failed (${response.status})`);
  }
  return data;
}

export const api = {
  // Health & Overview
  getHealth: () => request("/api/health"),
  getOverviewStats: () => request("/api/overview/stats"),

  // Metric Registry
  getMetrics: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/api/metrics${query ? `?${query}` : ""}`);
  },
  createMetric: (payload) =>
    request("/api/metrics", { method: "POST", body: JSON.stringify(payload) }),
  updateMetric: (id, payload) =>
    request(`/api/metrics/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteMetric: (id) => request(`/api/metrics/${id}`, { method: "DELETE" }),

  // Semantic Layer
  getSemanticDefinitions: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/api/semantic-definitions${query ? `?${query}` : ""}`);
  },
  getDefinitionVersions: (id) => request(`/api/semantic-definitions/${id}/versions`),
  createSemanticDefinition: (payload) =>
    request("/api/semantic-definitions", { method: "POST", body: JSON.stringify(payload) }),
  updateSemanticDefinition: (id, payload) =>
    request(`/api/semantic-definitions/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteSemanticDefinition: (id) =>
    request(`/api/semantic-definitions/${id}`, { method: "DELETE" }),

  // Dashboards & Assignments
  getDashboards: () => request("/api/dashboards"),
  createDashboard: (payload) =>
    request("/api/dashboards", { method: "POST", body: JSON.stringify(payload) }),
  updateDashboard: (id, payload) =>
    request(`/api/dashboards/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteDashboard: (id) => request(`/api/dashboards/${id}`, { method: "DELETE" }),
  assignDashboardMetric: (dashboardId, payload) =>
    request(`/api/dashboards/${dashboardId}/metrics`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  removeDashboardMetric: (dashboardId, metricId) =>
    request(`/api/dashboards/${dashboardId}/metrics/${metricId}`, { method: "DELETE" }),

  // Consistency Checker & Discrepancies
  getConsistencyResults: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/api/consistency${query ? `?${query}` : ""}`);
  },
  runConsistencyCheck: (payload = {}) =>
    request("/api/consistency/check", { method: "POST", body: JSON.stringify(payload) }),
  getDiscrepancies: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/api/discrepancies${query ? `?${query}` : ""}`);
  },

  // Data Lineage
  getLineage: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/api/lineage${query ? `?${query}` : ""}`);
  },

  // Reconciliation
  getReconciliation: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/api/reconciliation${query ? `?${query}` : ""}`);
  },
  saveReconciliation: (payload) =>
    request("/api/reconciliation", { method: "POST", body: JSON.stringify(payload) }),
  deleteReconciliation: (id) =>
    request(`/api/reconciliation/${id}`, { method: "DELETE" }),
};
