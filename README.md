# Business Intelligence Semantic Layers With Metric Definition Consistency

A full-stack web application designed to eliminate metric definition drift across multiple Business Intelligence (BI) dashboards by enforcing a centralized semantic layer, rule-based formula consistency checking, discrepancy reporting, visual data lineage, and cross-dashboard numerical reconciliation.

---

## Technology Stack

- **Frontend:** React.js (Vite), HTML5, CSS3, JavaScript, Recharts
- **Backend:** Python 3, Flask, Flask-CORS, Flask REST API
- **Database:** MySQL (`business_intelligence_db`), MySQL Workbench

---

## Project Structure

```text
Business Intelligence Semantic Layers With Metric Definition Consistency/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Layout.jsx
│   │   │   ├── Modal.jsx
│   │   │   ├── StatCard.jsx
│   │   │   └── StatusBadge.jsx
│   │   ├── pages/
│   │   │   ├── OverviewPage.jsx
│   │   │   ├── MetricRegistryPage.jsx
│   │   │   ├── SemanticLayerPage.jsx
│   │   │   ├── DashboardManagementPage.jsx
│   │   │   ├── ConsistencyCheckerPage.jsx
│   │   │   ├── DiscrepancyReportsPage.jsx
│   │   │   ├── DataLineagePage.jsx
│   │   │   └── ReconciliationPage.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── backend/
│   ├── routes/
│   │   ├── overview_routes.py
│   │   ├── metric_routes.py
│   │   ├── semantic_routes.py
│   │   ├── dashboard_routes.py
│   │   ├── consistency_routes.py
│   │   ├── lineage_routes.py
│   │   └── reconciliation_routes.py
│   ├── services/
│   │   └── consistency_service.py
│   ├── app.py
│   ├── database.py
│   ├── requirements.txt
│   └── .env.example
├── database/
│   └── schema.sql
└── README.md
```

---

## Features & Modules

1. **Dashboard Overview:** Summary KPI cards (Total Metrics, Consistent Metrics, Inconsistent Metrics, Total Dashboards, Consistency Percentage), Recharts Bar/Pie/Line charts, and a live metric comparison snapshot.
2. **Metric Registry:** Full CRUD (Add, View, Edit, Delete, Search, Category Filter) for enterprise business metrics.
3. **Semantic Layer Management:** Centralized canonical formulas with automatic minor version bumping and a historical `metric_versions` audit log.
4. **Dashboard Management:** Manage BI dashboards (`Sales`, `Finance`, `Marketing`, `Operations`, etc.) and assign or edit dashboard-level formulas.
5. **Metric Consistency Checker:** Rule-based formula normalization and token comparison comparing dashboard formulas against the semantic layer standard, plus an interactive formula comparison tester.
6. **Discrepancy Reports:** Highlights inconsistent metric formulas, exact missing/extra/replaced terms, and plain-English explanations.
7. **Data Lineage:** End-to-end visual flow diagram (`Source Database → Source Table → Semantic Calculation → Target Dashboards`) with green/red consistency badges.
8. **Metric Reconciliation:** Side-by-side numerical reconciliation across dashboards with variance amounts, percentages, Recharts comparison charts, and an editable reconciliation ledger.

---

## Local Setup & Execution (Visual Studio Code)

### Step 1: Set Up the MySQL Database

1. Ensure **MySQL Server** is running locally on port `3306`.
2. Open **MySQL Workbench** and connect to your local MySQL instance.
3. Open `database/schema.sql` (`File → Open SQL Script...`) and click **Execute** (the lightning bolt icon).
4. Verify that `business_intelligence_db` is created with all 7 tables and sample data:
   - `metrics`
   - `semantic_definitions`
   - `metric_versions`
   - `dashboards`
   - `dashboard_metrics`
   - `consistency_results`
   - `metric_reconciliation`

### Step 2: Configure & Run the Flask Backend

Open **Terminal 1** in VS Code:

```bash
cd backend
pip install -r requirements.txt
```

Create a `.env` file inside `backend/` by copying `backend/.env.example`:

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=student
DB_NAME=business_intelligence_db
FLASK_PORT=5000
FLASK_DEBUG=True
```

Start the Flask API server:

```bash
python app.py
```

The backend runs at `http://localhost:5000`. Verify health at `http://localhost:5000/api/health`.

### Step 3: Run the React Frontend

Open **Terminal 2** in VS Code:

```bash
cd frontend
npm install
npm run dev
```

*(Note on Windows PowerShell: if `npm` script execution is restricted, run `npm.cmd install` and `npm.cmd run dev`.)*

Open your browser to `http://localhost:5173`.

---

## REST API Endpoints Summary

| Endpoint | Methods | Purpose |
| --- | --- | --- |
| `/api/health` | `GET` | Verify Flask & MySQL connectivity |
| `/api/overview/stats` | `GET` | Overview KPIs, chart data, and snapshots |
| `/api/metrics` | `GET`, `POST` | List/search or create business metrics |
| `/api/metrics/<id>` | `GET`, `PUT`, `DELETE` | View, update, or delete a metric |
| `/api/semantic-definitions` | `GET`, `POST` | List or create standard semantic definitions |
| `/api/semantic-definitions/<id>` | `PUT`, `DELETE` | Update standard formula (auto-versions & re-checks) |
| `/api/semantic-definitions/<id>/versions` | `GET` | Fetch version history for a metric |
| `/api/dashboards` | `GET`, `POST` | List or create BI dashboards |
| `/api/dashboards/<id>` | `PUT`, `DELETE` | Update or delete a dashboard |
| `/api/dashboards/<id>/metrics` | `POST` | Assign/update a metric formula on a dashboard |
| `/api/dashboards/<id>/metrics/<metric_id>` | `DELETE` | Unassign a metric from a dashboard |
| `/api/consistency` | `GET` | List formula consistency results |
| `/api/consistency/check` | `POST` | Run full consistency check or preview comparison |
| `/api/discrepancies` | `GET` | List inconsistent definitions with explanations |
| `/api/lineage` | `GET` | Fetch end-to-end metric lineage data |
| `/api/reconciliation` | `GET`, `POST` | Fetch reconciliation matrix or upsert entry |
| `/api/reconciliation/<id>` | `DELETE` | Delete a reconciliation record |
