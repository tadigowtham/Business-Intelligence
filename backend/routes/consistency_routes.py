from flask import Blueprint, request, jsonify
from mysql.connector import Error
from database import query_all
from services.consistency_service import compare_formulas, recompute_consistency

consistency_bp = Blueprint("consistency", __name__)


@consistency_bp.route("/api/consistency", methods=["GET"])
def get_consistency_results():
    """Return consistency check results with optional filtering."""
    status_filter = request.args.get("status", "").strip()
    dashboard_id = request.args.get("dashboard_id", "").strip()
    metric_id = request.args.get("metric_id", "").strip()
    search = request.args.get("search", "").strip()

    try:
        sql = """
            SELECT
                cr.id,
                cr.metric_id,
                m.metric_name,
                m.category,
                cr.dashboard_id,
                d.dashboard_name,
                d.department,
                cr.semantic_definition_id,
                sd.version AS semantic_version,
                cr.standard_formula,
                cr.dashboard_formula,
                cr.status,
                cr.difference_found,
                cr.explanation,
                cr.checked_at
            FROM consistency_results cr
            INNER JOIN metrics m ON cr.metric_id = m.id
            INNER JOIN dashboards d ON cr.dashboard_id = d.id
            INNER JOIN semantic_definitions sd ON cr.semantic_definition_id = sd.id
            WHERE 1=1
        """
        params = []
        if status_filter and status_filter.lower() != "all":
            sql += " AND cr.status = %s"
            params.append(status_filter)
        if dashboard_id and dashboard_id.isdigit():
            sql += " AND cr.dashboard_id = %s"
            params.append(int(dashboard_id))
        if metric_id and metric_id.isdigit():
            sql += " AND cr.metric_id = %s"
            params.append(int(metric_id))
        if search:
            like = f"%{search}%"
            sql += " AND (m.metric_name LIKE %s OR d.dashboard_name LIKE %s OR cr.standard_formula LIKE %s OR cr.dashboard_formula LIKE %s OR cr.difference_found LIKE %s)"
            params.extend([like, like, like, like, like])

        sql += " ORDER BY m.metric_name ASC, d.dashboard_name ASC"
        rows = query_all(sql, tuple(params))
        return jsonify(rows), 200
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500


@consistency_bp.route("/api/consistency/check", methods=["POST"])
def run_consistency_check():
    """
    Recompute consistency across all or selected dashboard metrics in MySQL,
    or run a live formula comparison preview if preview=True is provided.
    """
    data = request.get_json(silent=True) or {}

    if data.get("preview"):
        standard_formula = str(data.get("standard_formula", "")).strip()
        dashboard_formula = str(data.get("dashboard_formula", "")).strip()
        metric_name = str(data.get("metric_name", "Metric")).strip() or "Metric"
        dashboard_name = str(data.get("dashboard_name", "Target Dashboard")).strip() or "Target Dashboard"

        if not standard_formula or not dashboard_formula:
            return jsonify({"error": "Both standard_formula and dashboard_formula are required for comparison."}), 400

        comparison = compare_formulas(metric_name, dashboard_name, standard_formula, dashboard_formula)
        return jsonify(comparison), 200

    metric_id = data.get("metric_id")
    dashboard_id = data.get("dashboard_id")

    try:
        results = recompute_consistency(metric_id=metric_id, dashboard_id=dashboard_id)
        consistent_count = sum(1 for r in results if r["status"] == "Consistent")
        inconsistent_count = sum(1 for r in results if r["status"] == "Inconsistent")
        return jsonify({
            "message": "Consistency check completed successfully.",
            "total_checked": len(results),
            "consistent_count": consistent_count,
            "inconsistent_count": inconsistent_count,
            "results": results,
        }), 200
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500


@consistency_bp.route("/api/discrepancies", methods=["GET"])
def get_discrepancies():
    """Return all detected inconsistencies with dashboard/category summary."""
    dashboard_id = request.args.get("dashboard_id", "").strip()
    search = request.args.get("search", "").strip()

    try:
        sql = """
            SELECT
                cr.id,
                cr.metric_id,
                m.metric_name,
                m.category,
                m.owner AS metric_owner,
                cr.dashboard_id,
                d.dashboard_name,
                d.department,
                d.owner AS dashboard_owner,
                sd.version AS semantic_version,
                cr.standard_formula,
                cr.dashboard_formula,
                cr.status,
                cr.difference_found,
                cr.explanation,
                cr.checked_at
            FROM consistency_results cr
            INNER JOIN metrics m ON cr.metric_id = m.id
            INNER JOIN dashboards d ON cr.dashboard_id = d.id
            INNER JOIN semantic_definitions sd ON cr.semantic_definition_id = sd.id
            WHERE cr.status = 'Inconsistent'
        """
        params = []
        if dashboard_id and dashboard_id.isdigit():
            sql += " AND cr.dashboard_id = %s"
            params.append(int(dashboard_id))
        if search:
            like = f"%{search}%"
            sql += " AND (m.metric_name LIKE %s OR d.dashboard_name LIKE %s OR cr.difference_found LIKE %s OR cr.explanation LIKE %s)"
            params.extend([like, like, like, like])

        sql += " ORDER BY cr.checked_at DESC, m.metric_name ASC"
        discrepancies = query_all(sql, tuple(params))

        by_dashboard = query_all("""
            SELECT
                d.dashboard_name,
                COUNT(cr.id) AS discrepancy_count
            FROM dashboards d
            LEFT JOIN consistency_results cr ON d.id = cr.dashboard_id AND cr.status = 'Inconsistent'
            GROUP BY d.id, d.dashboard_name
            ORDER BY discrepancy_count DESC, d.dashboard_name ASC
        """)

        return jsonify({
            "total_discrepancies": len(discrepancies),
            "discrepancies": discrepancies,
            "by_dashboard": by_dashboard,
        }), 200
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500
