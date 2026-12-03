from flask import Blueprint, jsonify
from mysql.connector import Error
from database import query_all, query_one

overview_bp = Blueprint("overview", __name__)


@overview_bp.route("/api/overview/stats", methods=["GET"])
def get_overview_stats():
    """Return summary KPIs, chart series, and recent consistency results."""
    try:
        metric_count_row = query_one("SELECT COUNT(*) AS total_metrics FROM metrics")
        dashboard_count_row = query_one("SELECT COUNT(*) AS total_dashboards FROM dashboards")

        total_metrics = metric_count_row["total_metrics"] if metric_count_row else 0
        total_dashboards = dashboard_count_row["total_dashboards"] if dashboard_count_row else 0

        # Metric-level consistency: a metric is consistent if it has >=1 check and 0 inconsistent checks
        metric_status_rows = query_all("""
            SELECT
                m.id,
                m.metric_name,
                COUNT(cr.id) AS total_checks,
                SUM(CASE WHEN cr.status = 'Consistent' THEN 1 ELSE 0 END) AS consistent_count,
                SUM(CASE WHEN cr.status = 'Inconsistent' THEN 1 ELSE 0 END) AS inconsistent_count
            FROM metrics m
            LEFT JOIN consistency_results cr ON m.id = cr.metric_id
            GROUP BY m.id, m.metric_name
        """)

        consistent_metrics = 0
        inconsistent_metrics = 0
        unassigned_metrics = 0
        for row in metric_status_rows:
            if row["total_checks"] == 0:
                unassigned_metrics += 1
            elif row["inconsistent_count"] and row["inconsistent_count"] > 0:
                inconsistent_metrics += 1
            else:
                consistent_metrics += 1

        check_stats = query_one("""
            SELECT
                COUNT(*) AS total_checks,
                COALESCE(SUM(CASE WHEN status = 'Consistent' THEN 1 ELSE 0 END), 0) AS consistent_checks,
                COALESCE(SUM(CASE WHEN status = 'Inconsistent' THEN 1 ELSE 0 END), 0) AS inconsistent_checks
            FROM consistency_results
        """)

        total_checks = check_stats["total_checks"] if check_stats else 0
        consistent_checks = int(check_stats["consistent_checks"] or 0) if check_stats else 0
        inconsistent_checks = int(check_stats["inconsistent_checks"] or 0) if check_stats else 0

        consistency_percentage = (
            round((consistent_checks / total_checks) * 100, 1) if total_checks > 0 else 100.0
        )
        evaluated_metrics = consistent_metrics + inconsistent_metrics
        metric_consistency_percentage = (
            round((consistent_metrics / evaluated_metrics) * 100, 1) if evaluated_metrics > 0 else 100.0
        )

        by_dashboard = query_all("""
            SELECT
                d.id AS dashboard_id,
                d.dashboard_name,
                d.department,
                COUNT(cr.id) AS total_metrics,
                COALESCE(SUM(CASE WHEN cr.status = 'Consistent' THEN 1 ELSE 0 END), 0) AS consistent_count,
                COALESCE(SUM(CASE WHEN cr.status = 'Inconsistent' THEN 1 ELSE 0 END), 0) AS inconsistent_count
            FROM dashboards d
            LEFT JOIN consistency_results cr ON d.id = cr.dashboard_id
            GROUP BY d.id, d.dashboard_name, d.department
            ORDER BY d.id
        """)

        for item in by_dashboard:
            item["consistent_count"] = int(item["consistent_count"] or 0)
            item["inconsistent_count"] = int(item["inconsistent_count"] or 0)
            total = item["total_metrics"] or 0
            item["consistency_rate"] = round((item["consistent_count"] / total) * 100, 1) if total > 0 else 100.0

        by_category = query_all("""
            SELECT category, COUNT(*) AS metric_count
            FROM metrics
            GROUP BY category
            ORDER BY metric_count DESC
        """)

        recent_checks = query_all("""
            SELECT
                cr.id,
                m.metric_name,
                m.category,
                d.dashboard_name,
                cr.standard_formula,
                cr.dashboard_formula,
                cr.status,
                cr.difference_found,
                cr.checked_at
            FROM consistency_results cr
            INNER JOIN metrics m ON cr.metric_id = m.id
            INNER JOIN dashboards d ON cr.dashboard_id = d.id
            ORDER BY cr.status DESC, cr.checked_at DESC, m.metric_name
            LIMIT 10
        """)

        reconciliation_trend = query_all("""
            SELECT
                period_label,
                COUNT(*) AS total_entries,
                SUM(CASE WHEN reconciliation_status = 'Matched' THEN 1 ELSE 0 END) AS matched_count,
                SUM(CASE WHEN reconciliation_status = 'Discrepancy' THEN 1 ELSE 0 END) AS discrepancy_count,
                ROUND(AVG(ABS(variance_percent)), 2) AS avg_abs_variance_pct
            FROM metric_reconciliation
            GROUP BY period_label
            ORDER BY MIN(reconciled_at) ASC
        """)

        for row in reconciliation_trend:
            row["matched_count"] = int(row["matched_count"] or 0)
            row["discrepancy_count"] = int(row["discrepancy_count"] or 0)
            total = row["total_entries"] or 0
            row["match_rate"] = round((row["matched_count"] / total) * 100, 1) if total > 0 else 100.0

        return jsonify({
            "summary": {
                "total_metrics": total_metrics,
                "consistent_metrics": consistent_metrics,
                "inconsistent_metrics": inconsistent_metrics,
                "unassigned_metrics": unassigned_metrics,
                "total_dashboards": total_dashboards,
                "total_checks": total_checks,
                "consistent_checks": consistent_checks,
                "inconsistent_checks": inconsistent_checks,
                "consistency_percentage": consistency_percentage,
                "metric_consistency_percentage": metric_consistency_percentage,
            },
            "by_dashboard": by_dashboard,
            "by_category": by_category,
            "recent_checks": recent_checks,
            "reconciliation_trend": reconciliation_trend,
        }), 200
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500
