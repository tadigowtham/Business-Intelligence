import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import OverviewPage from "./pages/OverviewPage";
import MetricRegistryPage from "./pages/MetricRegistryPage";
import SemanticLayerPage from "./pages/SemanticLayerPage";
import DashboardManagementPage from "./pages/DashboardManagementPage";
import ConsistencyCheckerPage from "./pages/ConsistencyCheckerPage";
import DiscrepancyReportsPage from "./pages/DiscrepancyReportsPage";
import DataLineagePage from "./pages/DataLineagePage";
import ReconciliationPage from "./pages/ReconciliationPage";

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/metrics" element={<MetricRegistryPage />} />
          <Route path="/semantic-layer" element={<SemanticLayerPage />} />
          <Route path="/dashboards" element={<DashboardManagementPage />} />
          <Route path="/consistency-checker" element={<ConsistencyCheckerPage />} />
          <Route path="/discrepancies" element={<DiscrepancyReportsPage />} />
          <Route path="/lineage" element={<DataLineagePage />} />
          <Route path="/reconciliation" element={<ReconciliationPage />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
