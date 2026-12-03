import React, { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Database,
  Layers,
  MonitorSmartphone,
  CheckCircle2,
  AlertTriangle,
  GitBranch,
  Scale,
  Menu,
  X,
} from "lucide-react";
import { api } from "../services/api";

const NAV_ITEMS = [
  { path: "/", label: "Overview", icon: LayoutDashboard, section: "Analytics" },
  { path: "/metrics", label: "Metric Registry", icon: Database, section: "Governance" },
  { path: "/semantic-layer", label: "Semantic Layer", icon: Layers, section: "Governance" },
  { path: "/dashboards", label: "Dashboard Management", icon: MonitorSmartphone, section: "Governance" },
  { path: "/consistency-checker", label: "Consistency Checker", icon: CheckCircle2, section: "Verification" },
  { path: "/discrepancies", label: "Discrepancy Reports", icon: AlertTriangle, section: "Verification" },
  { path: "/lineage", label: "Data Lineage", icon: GitBranch, section: "Traceability" },
  { path: "/reconciliation", label: "Reconciliation", icon: Scale, section: "Traceability" },
];

const PAGE_TITLES = {
  "/": { title: "Dashboard Overview", subtitle: "Real-time semantic metric consistency across BI dashboards" },
  "/metrics": { title: "Metric Registry", subtitle: "Manage enterprise business metrics, owners, and data sources" },
  "/semantic-layer": { title: "Semantic Layer Management", subtitle: "Centralized canonical metric formulas and version history" },
  "/dashboards": { title: "Dashboard Management", subtitle: "Configure BI dashboards and assign dashboard-level formulas" },
  "/consistency-checker": { title: "Metric Consistency Checker", subtitle: "Rule-based formula normalization and standard vs. dashboard comparison" },
  "/discrepancies": { title: "Discrepancy Reports", subtitle: "Detailed root-cause analysis of mismatched metric formulas" },
  "/lineage": { title: "Data Lineage", subtitle: "End-to-end visual trace from database tables to BI dashboards" },
  "/reconciliation": { title: "Metric Reconciliation", subtitle: "Compare calculated metric values and detect numerical variance" },
};

export default function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dbStatus, setDbStatus] = useState({ ok: true, label: "Checking MySQL..." });
  const location = useLocation();

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let mounted = true;
    api
      .getHealth()
      .then((res) => {
        if (mounted) {
          setDbStatus({
            ok: Boolean(res.database_connected),
            label: res.database_connected ? "MySQL Connected" : "MySQL Disconnected",
          });
        }
      })
      .catch(() => {
        if (mounted) {
          setDbStatus({ ok: false, label: "Backend Offline" });
        }
      });
    return () => {
      mounted = false;
    };
  }, [location.pathname]);

  const currentMeta = PAGE_TITLES[location.pathname] || PAGE_TITLES["/"];
  const sections = ["Analytics", "Governance", "Verification", "Traceability"];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-icon">
            <Layers size={20} />
          </div>
          <div>
            <div className="brand-title">BI Semantic Layer</div>
            <div className="brand-subtitle">Metric Consistency Suite</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {sections.map((section) => (
            <React.Fragment key={section}>
              <div className="nav-section-label">{section}</div>
              {NAV_ITEMS.filter((item) => item.section === section).map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === "/"}
                    className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
                  >
                    <Icon size={17} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </React.Fragment>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div>DB: business_intelligence_db</div>
          <div style={{ marginTop: 2, color: "#64748b" }}>Flask REST API + MySQL</div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="menu-toggle"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label="Toggle navigation"
            >
              {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <div>
              <div className="topbar-title">{currentMeta.title}</div>
              <div className="topbar-subtitle">{currentMeta.subtitle}</div>
            </div>
          </div>

          <div className="topbar-right">
            <span className={`db-pill ${dbStatus.ok ? "ok" : "error"}`}>
              <span className={`dot ${dbStatus.ok ? "green" : "red"}`} />
              {dbStatus.label}
            </span>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
