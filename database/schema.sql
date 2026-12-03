-- ============================================================================
-- Business Intelligence Semantic Layers With Metric Definition Consistency
-- Database Schema & Sample Data
-- Compatible with MySQL 8.0+ / 9.x & MySQL Workbench
-- ============================================================================

CREATE DATABASE IF NOT EXISTS business_intelligence_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE business_intelligence_db;

-- Drop tables in reverse dependency order for clean re-initialization
DROP TABLE IF EXISTS metric_reconciliation;
DROP TABLE IF EXISTS consistency_results;
DROP TABLE IF EXISTS dashboard_metrics;
DROP TABLE IF EXISTS metric_versions;
DROP TABLE IF EXISTS semantic_definitions;
DROP TABLE IF EXISTS dashboards;
DROP TABLE IF EXISTS metrics;

-- ============================================================================
-- 1. metrics: Central Metric Registry
-- ============================================================================
CREATE TABLE metrics (
    id INT AUTO_INCREMENT PRIMARY KEY,
    metric_name VARCHAR(120) NOT NULL UNIQUE,
    description TEXT NOT NULL,
    formula VARCHAR(500) NOT NULL,
    category VARCHAR(80) NOT NULL,
    data_source VARCHAR(150) NOT NULL,
    owner VARCHAR(100) NOT NULL,
    version VARCHAR(20) NOT NULL DEFAULT 'v1.0',
    created_date DATE NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ============================================================================
-- 2. semantic_definitions: Centralized Semantic Layer Standard Definitions
-- ============================================================================
CREATE TABLE semantic_definitions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    metric_id INT NOT NULL UNIQUE,
    metric_name VARCHAR(120) NOT NULL,
    standard_formula VARCHAR(500) NOT NULL,
    normalized_formula VARCHAR(500) NOT NULL,
    business_rule TEXT,
    data_source_table VARCHAR(150) NOT NULL,
    calculation_step VARCHAR(200) NOT NULL,
    version VARCHAR(20) NOT NULL DEFAULT 'v1.0',
    owner VARCHAR(100) NOT NULL,
    status ENUM('Active', 'Draft', 'Deprecated') NOT NULL DEFAULT 'Active',
    updated_date DATE NOT NULL,
    CONSTRAINT fk_semantic_metric
        FOREIGN KEY (metric_id) REFERENCES metrics(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

-- ============================================================================
-- 3. metric_versions: Version History for Semantic Metric Definitions
-- ============================================================================
CREATE TABLE metric_versions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    semantic_definition_id INT NOT NULL,
    metric_id INT NOT NULL,
    version VARCHAR(20) NOT NULL,
    formula VARCHAR(500) NOT NULL,
    change_summary VARCHAR(300) NOT NULL,
    changed_by VARCHAR(100) NOT NULL,
    changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_version_semantic
        FOREIGN KEY (semantic_definition_id) REFERENCES semantic_definitions(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_version_metric
        FOREIGN KEY (metric_id) REFERENCES metrics(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

-- ============================================================================
-- 4. dashboards: Business Intelligence Dashboards
-- ============================================================================
CREATE TABLE dashboards (
    id INT AUTO_INCREMENT PRIMARY KEY,
    dashboard_name VARCHAR(120) NOT NULL UNIQUE,
    department VARCHAR(80) NOT NULL,
    description TEXT,
    owner VARCHAR(100) NOT NULL,
    refresh_frequency VARCHAR(50) NOT NULL DEFAULT 'Daily',
    created_date DATE NOT NULL
);

-- ============================================================================
-- 5. dashboard_metrics: Metrics & Formulas Used Inside Each Dashboard
-- ============================================================================
CREATE TABLE dashboard_metrics (
    id INT AUTO_INCREMENT PRIMARY KEY,
    dashboard_id INT NOT NULL,
    metric_id INT NOT NULL,
    dashboard_formula VARCHAR(500) NOT NULL,
    normalized_formula VARCHAR(500) NOT NULL,
    source_table VARCHAR(150) NOT NULL,
    transformation_step VARCHAR(200) NOT NULL,
    last_updated DATE NOT NULL,
    CONSTRAINT uq_dashboard_metric UNIQUE (dashboard_id, metric_id),
    CONSTRAINT fk_dm_dashboard
        FOREIGN KEY (dashboard_id) REFERENCES dashboards(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_dm_metric
        FOREIGN KEY (metric_id) REFERENCES metrics(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

-- ============================================================================
-- 6. consistency_results: Consistency Checks & Discrepancy Analysis
-- ============================================================================
CREATE TABLE consistency_results (
    id INT AUTO_INCREMENT PRIMARY KEY,
    metric_id INT NOT NULL,
    dashboard_id INT NOT NULL,
    semantic_definition_id INT NOT NULL,
    standard_formula VARCHAR(500) NOT NULL,
    dashboard_formula VARCHAR(500) NOT NULL,
    status ENUM('Consistent', 'Inconsistent') NOT NULL,
    difference_found TEXT,
    explanation TEXT,
    checked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_consistency_metric_dash UNIQUE (metric_id, dashboard_id),
    CONSTRAINT fk_cr_metric
        FOREIGN KEY (metric_id) REFERENCES metrics(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_cr_dashboard
        FOREIGN KEY (dashboard_id) REFERENCES dashboards(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_cr_semantic
        FOREIGN KEY (semantic_definition_id) REFERENCES semantic_definitions(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

-- ============================================================================
-- 7. metric_reconciliation: Numerical Value Reconciliation Across Dashboards
-- ============================================================================
CREATE TABLE metric_reconciliation (
    id INT AUTO_INCREMENT PRIMARY KEY,
    metric_id INT NOT NULL,
    dashboard_id INT NOT NULL,
    period_label VARCHAR(50) NOT NULL,
    standard_value DECIMAL(15, 2) NOT NULL,
    dashboard_value DECIMAL(15, 2) NOT NULL,
    variance_amount DECIMAL(15, 2) NOT NULL,
    variance_percent DECIMAL(8, 2) NOT NULL,
    reconciliation_status ENUM('Matched', 'Discrepancy') NOT NULL,
    notes VARCHAR(300),
    reconciled_at DATE NOT NULL,
    CONSTRAINT uq_reconciliation_period UNIQUE (metric_id, dashboard_id, period_label),
    CONSTRAINT fk_mr_metric
        FOREIGN KEY (metric_id) REFERENCES metrics(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_mr_dashboard
        FOREIGN KEY (dashboard_id) REFERENCES dashboards(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

-- ============================================================================
-- SAMPLE DATA INSERTS
-- ============================================================================

-- 1. Metrics
INSERT INTO metrics (id, metric_name, description, formula, category, data_source, owner, version, created_date) VALUES
(1, 'Revenue', 'Net recognized revenue after deducting customer discounts and product returns.', 'Sales - Discounts - Returns', 'Financial', 'ERP Sales DB', 'Ananya Sharma', 'v2.0', '2026-01-10'),
(2, 'Gross Profit', 'Total revenue remaining after deducting cost of goods sold.', 'Revenue - COGS', 'Financial', 'Finance Data Warehouse', 'Rahul Verma', 'v1.1', '2026-01-12'),
(3, 'Customer Acquisition Cost', 'Average combined marketing and sales spend required to acquire one new customer.', '(Marketing Spend + Sales Spend) / New Customers', 'Marketing', 'CRM & Ad Analytics DB', 'Priya Nair', 'v1.2', '2026-01-18'),
(4, 'Net Profit Margin', 'Percentage of revenue retained as net income after all operating and tax expenses.', '(Net Income / Revenue) * 100', 'Financial', 'General Ledger DB', 'Rahul Verma', 'v1.0', '2026-01-22'),
(5, 'Customer Churn Rate', 'Percentage of starting active customers lost during a measurement period.', '(Churned Customers / Starting Customers) * 100', 'Customer', 'Subscription Billing DB', 'Vikram Patel', 'v1.0', '2026-02-02'),
(6, 'Average Order Value', 'Average net revenue generated per customer order.', 'Revenue / Total Orders', 'Sales', 'Order Management DB', 'Ananya Sharma', 'v1.1', '2026-02-08'),
(7, 'Order Fulfillment Rate', 'Percentage of total placed orders successfully delivered on schedule.', '(Fulfilled Orders / Total Orders) * 100', 'Operations', 'Supply Chain & WMS DB', 'Karan Mehta', 'v1.0', '2026-02-14');

-- 2. Semantic Definitions
INSERT INTO semantic_definitions (id, metric_id, metric_name, standard_formula, normalized_formula, business_rule, data_source_table, calculation_step, version, owner, status, updated_date) VALUES
(1, 1, 'Revenue', 'Sales - Discounts - Returns', 'sales - discounts - returns', 'Always deduct promotional discounts and credit-memo returns from gross sales.', 'sales_transactions', 'Revenue Calculation', 'v2.0', 'Ananya Sharma', 'Active', '2026-03-01'),
(2, 2, 'Gross Profit', 'Revenue - COGS', 'revenue - cogs', 'Use standardized Net Revenue minus direct Cost of Goods Sold (excluding shipping overhead).', 'finance_ledger_fact', 'Gross Margin Aggregation', 'v1.1', 'Rahul Verma', 'Active', '2026-02-20'),
(3, 3, 'Customer Acquisition Cost', '(Marketing Spend + Sales Spend) / New Customers', '( marketing spend + sales spend ) / new customers', 'Include both paid marketing campaigns and direct sales team acquisition expenses.', 'campaign_crm_spend', 'CAC Ratio Calculation', 'v1.2', 'Priya Nair', 'Active', '2026-03-05'),
(4, 4, 'Net Profit Margin', '(Net Income / Revenue) * 100', '( net income / revenue ) * 100', 'Express net income as a percentage of standardized Net Revenue.', 'gl_income_summary', 'Net Margin Computation', 'v1.0', 'Rahul Verma', 'Active', '2026-01-22'),
(5, 5, 'Customer Churn Rate', '(Churned Customers / Starting Customers) * 100', '( churned customers / starting customers ) * 100', 'Denominator must be active customers at the start of the billing period.', 'subscription_events', 'Churn Cohort Calculation', 'v1.0', 'Vikram Patel', 'Active', '2026-02-02'),
(6, 6, 'Average Order Value', 'Revenue / Total Orders', 'revenue / total orders', 'Divide Net Revenue by all valid placed orders (excluding cancelled drafts).', 'orders_fact', 'Order Value Averaging', 'v1.1', 'Ananya Sharma', 'Active', '2026-02-25'),
(7, 7, 'Order Fulfillment Rate', '(Fulfilled Orders / Total Orders) * 100', '( fulfilled orders / total orders ) * 100', 'Ratio of shipped and delivered orders to total confirmed customer orders.', 'warehouse_shipments', 'Fulfillment SLA Calculation', 'v1.0', 'Karan Mehta', 'Active', '2026-02-14');

-- 3. Metric Versions (Historical Semantic Layer Audit Trail)
INSERT INTO metric_versions (semantic_definition_id, metric_id, version, formula, change_summary, changed_by, changed_at) VALUES
(1, 1, 'v1.0', 'Sales', 'Initial gross sales revenue definition.', 'Ananya Sharma', '2026-01-10 09:30:00'),
(1, 1, 'v1.1', 'Sales - Discounts', 'Added promotional discount deduction per finance policy.', 'Ananya Sharma', '2026-02-01 11:15:00'),
(1, 1, 'v2.0', 'Sales - Discounts - Returns', 'Standardized net revenue by subtracting product returns.', 'Ananya Sharma', '2026-03-01 14:20:00'),
(2, 2, 'v1.0', 'Sales - COGS', 'Initial gross profit formula using raw sales.', 'Rahul Verma', '2026-01-12 10:00:00'),
(2, 2, 'v1.1', 'Revenue - COGS', 'Aligned gross profit to reference canonical Net Revenue.', 'Rahul Verma', '2026-02-20 16:45:00'),
(3, 3, 'v1.0', 'Marketing Spend / New Customers', 'Initial marketing-only acquisition cost.', 'Priya Nair', '2026-01-18 12:00:00'),
(3, 3, 'v1.2', '(Marketing Spend + Sales Spend) / New Customers', 'Included direct sales outreach costs for full CAC accuracy.', 'Priya Nair', '2026-03-05 15:10:00'),
(4, 4, 'v1.0', '(Net Income / Revenue) * 100', 'Initial standardized net profit margin formula.', 'Rahul Verma', '2026-01-22 10:30:00'),
(5, 5, 'v1.0', '(Churned Customers / Starting Customers) * 100', 'Initial churn rate standard using starting cohort base.', 'Vikram Patel', '2026-02-02 09:45:00'),
(6, 6, 'v1.0', 'Sales / Total Orders', 'Initial AOV based on gross sales.', 'Ananya Sharma', '2026-02-08 13:00:00'),
(6, 6, 'v1.1', 'Revenue / Total Orders', 'Updated numerator to standardized Net Revenue.', 'Ananya Sharma', '2026-02-25 17:00:00'),
(7, 7, 'v1.0', '(Fulfilled Orders / Total Orders) * 100', 'Initial supply chain SLA fulfillment percentage.', 'Karan Mehta', '2026-02-14 11:00:00');

-- 4. Dashboards
INSERT INTO dashboards (id, dashboard_name, department, description, owner, refresh_frequency, created_date) VALUES
(1, 'Sales Dashboard', 'Sales', 'Tracks daily revenue, order volume, average order value, and sales rep performance.', 'Ananya Sharma', 'Hourly', '2026-01-15'),
(2, 'Finance Dashboard', 'Finance', 'Executive P&L dashboard tracking revenue, gross profit, and net profit margins.', 'Rahul Verma', 'Daily', '2026-01-16'),
(3, 'Marketing Dashboard', 'Marketing', 'Monitors campaign ROI, customer acquisition cost, churn, and attribution revenue.', 'Priya Nair', 'Daily', '2026-01-20'),
(4, 'Operations Dashboard', 'Operations', 'Tracks warehouse fulfillment SLA, shipping costs, and operational efficiency.', 'Karan Mehta', 'Real-time', '2026-01-25');

-- 5. Dashboard Metrics (18 assignments across 4 dashboards)
INSERT INTO dashboard_metrics (dashboard_id, metric_id, dashboard_formula, normalized_formula, source_table, transformation_step, last_updated) VALUES
-- Sales Dashboard (6 metrics)
(1, 1, 'Sales - Discounts - Returns', 'sales - discounts - returns', 'sales_transactions', 'Sales Net Revenue Calc', '2026-03-10'),
(1, 2, 'Revenue - COGS', 'revenue - cogs', 'sales_margin_view', 'Sales Gross Profit Calc', '2026-03-10'),
(1, 3, '(Marketing Spend + Sales Spend) / New Customers', '( marketing spend + sales spend ) / new customers', 'crm_acquisition_mart', 'Blended CAC Calc', '2026-03-11'),
(1, 5, '(Churned Customers / Ending Customers) * 100', '( churned customers / ending customers ) * 100', 'crm_retention_table', 'Monthly Ending Churn Calc', '2026-03-12'),
(1, 6, 'Revenue / Total Orders', 'revenue / total orders', 'orders_fact', 'Sales AOV Aggregation', '2026-03-10'),
(1, 7, '(Fulfilled Orders / Total Orders) * 100', '( fulfilled orders / total orders ) * 100', 'orders_fulfillment_view', 'Delivery SLA Calc', '2026-03-10'),

-- Finance Dashboard (4 metrics)
(2, 1, 'Sales - Discounts', 'sales - discounts', 'finance_ar_summary', 'AR Revenue Recognition', '2026-03-08'),
(2, 2, 'Revenue - COGS', 'revenue - cogs', 'finance_ledger_fact', 'GL Gross Profit Calc', '2026-03-10'),
(2, 3, '(Marketing Spend + Sales Spend) / New Customers', '( marketing spend + sales spend ) / new customers', 'gl_expense_allocation', 'Finance CAC Rollup', '2026-03-10'),
(2, 4, '(Net Income / Revenue) * 100', '( net income / revenue ) * 100', 'gl_income_summary', 'Net Margin Ratio', '2026-03-10'),

-- Marketing Dashboard (4 metrics)
(3, 1, 'Sales - Discounts - Returns', 'sales - discounts - returns', 'marketing_attribution_mart', 'Attributed Revenue Calc', '2026-03-11'),
(3, 3, 'Marketing Spend / New Customers', 'marketing spend / new customers', 'ad_spend_daily', 'Paid Channel CAC Calc', '2026-03-09'),
(3, 5, '(Churned Customers / Starting Customers) * 100', '( churned customers / starting customers ) * 100', 'subscription_events', 'Cohort Churn Calc', '2026-03-11'),
(3, 6, 'Revenue / Total Orders', 'revenue / total orders', 'campaign_orders_view', 'Campaign AOV Calc', '2026-03-11'),

-- Operations Dashboard (4 metrics)
(4, 2, 'Revenue - COGS - Shipping Cost', 'revenue - cogs - shipping cost', 'ops_cost_ledger', 'Ops Adjusted Margin Calc', '2026-03-12'),
(4, 4, '(Net Income / Revenue) * 100', '( net income / revenue ) * 100', 'gl_income_summary', 'Ops Margin Benchmark', '2026-03-10'),
(4, 6, 'Revenue / Completed Orders', 'revenue / completed orders', 'warehouse_orders_fact', 'Completed Order Value', '2026-03-12'),
(4, 7, '(Fulfilled Orders / Total Orders) * 100', '( fulfilled orders / total orders ) * 100', 'warehouse_shipments', 'Fulfillment SLA Calc', '2026-03-10');

-- 6. Consistency Results (Matches the 18 dashboard_metrics above)
INSERT INTO consistency_results (metric_id, dashboard_id, semantic_definition_id, standard_formula, dashboard_formula, status, difference_found, explanation, checked_at) VALUES
(1, 1, 1, 'Sales - Discounts - Returns', 'Sales - Discounts - Returns', 'Consistent', 'None', 'Sales Dashboard formula matches the semantic layer standard definition.', '2026-03-15 10:00:00'),
(2, 1, 2, 'Revenue - COGS', 'Revenue - COGS', 'Consistent', 'None', 'Sales Dashboard formula matches the semantic layer standard definition.', '2026-03-15 10:00:00'),
(3, 1, 3, '(Marketing Spend + Sales Spend) / New Customers', '(Marketing Spend + Sales Spend) / New Customers', 'Consistent', 'None', 'Sales Dashboard formula matches the semantic layer standard definition.', '2026-03-15 10:00:00'),
(5, 1, 5, '(Churned Customers / Starting Customers) * 100', '(Churned Customers / Ending Customers) * 100', 'Inconsistent', 'Replaced "Starting Customers" with "Ending Customers"', 'Sales Dashboard divides churned customers by Ending Customers instead of Starting Customers, distorting the churn percentage.', '2026-03-15 10:00:00'),
(6, 1, 6, 'Revenue / Total Orders', 'Revenue / Total Orders', 'Consistent', 'None', 'Sales Dashboard formula matches the semantic layer standard definition.', '2026-03-15 10:00:00'),
(7, 1, 7, '(Fulfilled Orders / Total Orders) * 100', '(Fulfilled Orders / Total Orders) * 100', 'Consistent', 'None', 'Sales Dashboard formula matches the semantic layer standard definition.', '2026-03-15 10:00:00'),

(1, 2, 1, 'Sales - Discounts - Returns', 'Sales - Discounts', 'Inconsistent', 'Missing term: Returns', 'Finance Dashboard omits "- Returns" from the standard Revenue calculation, overstating net revenue.', '2026-03-15 10:00:00'),
(2, 2, 2, 'Revenue - COGS', 'Revenue - COGS', 'Consistent', 'None', 'Finance Dashboard formula matches the semantic layer standard definition.', '2026-03-15 10:00:00'),
(3, 2, 3, '(Marketing Spend + Sales Spend) / New Customers', '(Marketing Spend + Sales Spend) / New Customers', 'Consistent', 'None', 'Finance Dashboard formula matches the semantic layer standard definition.', '2026-03-15 10:00:00'),
(4, 2, 4, '(Net Income / Revenue) * 100', '(Net Income / Revenue) * 100', 'Consistent', 'None', 'Finance Dashboard formula matches the semantic layer standard definition.', '2026-03-15 10:00:00'),

(1, 3, 1, 'Sales - Discounts - Returns', 'Sales - Discounts - Returns', 'Consistent', 'None', 'Marketing Dashboard formula matches the semantic layer standard definition.', '2026-03-15 10:00:00'),
(3, 3, 3, '(Marketing Spend + Sales Spend) / New Customers', 'Marketing Spend / New Customers', 'Inconsistent', 'Missing term: Sales Spend', 'Marketing Dashboard excludes "Sales Spend" from Customer Acquisition Cost, underreporting true acquisition cost.', '2026-03-15 10:00:00'),
(5, 3, 5, '(Churned Customers / Starting Customers) * 100', '(Churned Customers / Starting Customers) * 100', 'Consistent', 'None', 'Marketing Dashboard formula matches the semantic layer standard definition.', '2026-03-15 10:00:00'),
(6, 3, 6, 'Revenue / Total Orders', 'Revenue / Total Orders', 'Consistent', 'None', 'Marketing Dashboard formula matches the semantic layer standard definition.', '2026-03-15 10:00:00'),

(2, 4, 2, 'Revenue - COGS', 'Revenue - COGS - Shipping Cost', 'Inconsistent', 'Extra term: Shipping Cost', 'Operations Dashboard subtracts "Shipping Cost" from Gross Profit, which is excluded in the semantic layer standard.', '2026-03-15 10:00:00'),
(4, 4, 4, '(Net Income / Revenue) * 100', '(Net Income / Revenue) * 100', 'Consistent', 'None', 'Operations Dashboard formula matches the semantic layer standard definition.', '2026-03-15 10:00:00'),
(6, 4, 6, 'Revenue / Total Orders', 'Revenue / Completed Orders', 'Inconsistent', 'Replaced "Total Orders" with "Completed Orders"', 'Operations Dashboard uses "Completed Orders" instead of "Total Orders" in the denominator, inflating Average Order Value.', '2026-03-15 10:00:00'),
(7, 4, 7, '(Fulfilled Orders / Total Orders) * 100', '(Fulfilled Orders / Total Orders) * 100', 'Consistent', 'None', 'Operations Dashboard formula matches the semantic layer standard definition.', '2026-03-15 10:00:00');

-- 7. Metric Reconciliation (Sample numerical reconciliation across periods)
INSERT INTO metric_reconciliation (metric_id, dashboard_id, period_label, standard_value, dashboard_value, variance_amount, variance_percent, reconciliation_status, notes, reconciled_at) VALUES
-- Revenue (Q1 2026 & Q2 2026 & Q3 2026) - Finance omits Returns ($45,000 in Q1, $52,000 in Q2, $48,500 in Q3)
(1, 1, 'Q1 2026', 1250000.00, 1250000.00, 0.00, 0.00, 'Matched', 'Matches standard Sales - Discounts - Returns', '2026-04-05'),
(1, 2, 'Q1 2026', 1250000.00, 1295000.00, 45000.00, 3.60, 'Discrepancy', 'Finance excluded $45,000 in product returns', '2026-04-05'),
(1, 3, 'Q1 2026', 1250000.00, 1250000.00, 0.00, 0.00, 'Matched', 'Matches standard Net Revenue definition', '2026-04-05'),

(1, 1, 'Q2 2026', 1380000.00, 1380000.00, 0.00, 0.00, 'Matched', 'Matches standard Net Revenue definition', '2026-07-05'),
(1, 2, 'Q2 2026', 1380000.00, 1432000.00, 52000.00, 3.77, 'Discrepancy', 'Finance excluded $52,000 in product returns', '2026-07-05'),
(1, 3, 'Q2 2026', 1380000.00, 1380000.00, 0.00, 0.00, 'Matched', 'Matches standard Net Revenue definition', '2026-07-05'),

(1, 1, 'Q3 2026', 1490000.00, 1490000.00, 0.00, 0.00, 'Matched', 'Matches standard Net Revenue definition', '2026-10-05'),
(1, 2, 'Q3 2026', 1490000.00, 1538500.00, 48500.00, 3.26, 'Discrepancy', 'Finance excluded $48,500 in product returns', '2026-10-05'),
(1, 3, 'Q3 2026', 1490000.00, 1490000.00, 0.00, 0.00, 'Matched', 'Matches standard Net Revenue definition', '2026-10-05'),

-- Gross Profit (Q3 2026) - Operations deducts Shipping Cost ($34,000)
(2, 1, 'Q3 2026', 620000.00, 620000.00, 0.00, 0.00, 'Matched', 'Consistent with Revenue - COGS', '2026-10-05'),
(2, 2, 'Q3 2026', 620000.00, 620000.00, 0.00, 0.00, 'Matched', 'Consistent with Revenue - COGS', '2026-10-05'),
(2, 4, 'Q3 2026', 620000.00, 586000.00, -34000.00, -5.48, 'Discrepancy', 'Operations subtracted $34,000 shipping cost', '2026-10-05'),

-- Customer Acquisition Cost (Q3 2026) - Marketing omits Sales Spend
(3, 1, 'Q3 2026', 240.00, 240.00, 0.00, 0.00, 'Matched', 'Includes Marketing + Sales Spend', '2026-10-05'),
(3, 2, 'Q3 2026', 240.00, 240.00, 0.00, 0.00, 'Matched', 'Includes Marketing + Sales Spend', '2026-10-05'),
(3, 3, 'Q3 2026', 240.00, 155.00, -85.00, -35.42, 'Discrepancy', 'Marketing omitted $85/customer in Sales Spend', '2026-10-05'),

-- Average Order Value (Q3 2026) - Operations uses Completed Orders instead of Total Orders
(6, 1, 'Q3 2026', 149.00, 149.00, 0.00, 0.00, 'Matched', 'Uses Revenue / Total Orders', '2026-10-05'),
(6, 3, 'Q3 2026', 149.00, 149.00, 0.00, 0.00, 'Matched', 'Uses Revenue / Total Orders', '2026-10-05'),
(6, 4, 'Q3 2026', 149.00, 161.50, 12.50, 8.39, 'Discrepancy', 'Operations divided by Completed Orders only', '2026-10-05');
