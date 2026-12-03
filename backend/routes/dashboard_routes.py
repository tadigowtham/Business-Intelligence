from datetime import date
from flask import Blueprint, request, jsonify
from mysql.connector import Error, IntegrityError
from database import query_all, query_one, execute_query
from services.consistency_service import normalize_formula, recompute_consistency

dashboard_bp = Blueprint("dashboards", __name__)


@dashboard_bp.route("/api/dashboards", methods=["GET"])
def get_dashboards():
    """Return all dashboards with their assigned metrics and consistency counts."""
    try:
        dashboards = query_all("""
            SELECT
                d.*,
                COUNT(DISTINCT dm.metric_id) AS metric_count,
                COALESCE(SUM(CASE WHEN cr.status = 'Consistent' THEN 1 ELSE 0 END), 0) AS consistent_count,
                COALESCE(SUM(CASE WHEN cr.status = 'Inconsistent' THEN 1 ELSE 0 END), 0) AS inconsistent_count
            FROM dashboards d
            LEFT JOIN dashboard_metrics dm ON d.id = dm.dashboard_id
            LEFT JOIN consistency_results cr ON d.id = cr.dashboard_id AND dm.metric_id = cr.metric_id
            GROUP BY d.id
            ORDER BY d.id ASC
        """)

        assignments = query_all("""
            SELECT
                dm.id,
                dm.dashboard_id,
                dm.metric_id,
                m.metric_name,
                m.category,
                dm.dashboard_formula,
                dm.source_table,
                dm.transformation_step,
                dm.last_updated,
                sd.standard_formula,
                COALESCE(cr.status, 'Pending') AS consistency_status
            FROM dashboard_metrics dm
            INNER JOIN metrics m ON dm.metric_id = m.id
            LEFT JOIN semantic_definitions sd ON dm.metric_id = sd.metric_id
            LEFT JOIN consistency_results cr ON dm.dashboard_id = cr.dashboard_id AND dm.metric_id = cr.metric_id
            ORDER BY m.metric_name ASC
        """)

        by_dash = {}
        for item in assignments:
            by_dash.setdefault(item["dashboard_id"], []).append(item)

        for dash in dashboards:
            dash["consistent_count"] = int(dash["consistent_count"] or 0)
            dash["inconsistent_count"] = int(dash["inconsistent_count"] or 0)
            dash["assigned_metrics"] = by_dash.get(dash["id"], [])

        return jsonify(dashboards), 200
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500


@dashboard_bp.route("/api/dashboards", methods=["POST"])
def create_dashboard():
    """Create a new BI dashboard."""
    data = request.get_json(silent=True) or {}
    dashboard_name = str(data.get("dashboard_name", "")).strip()
    department = str(data.get("department", "")).strip()
    description = str(data.get("description", "")).strip()
    owner = str(data.get("owner", "")).strip()
    refresh_frequency = str(data.get("refresh_frequency", "Daily")).strip() or "Daily"
    created_date = str(data.get("created_date", "")).strip() or date.today().strftime("%Y-%m-%d")

    if not dashboard_name or not department or not owner:
        return jsonify({"error": "dashboard_name, department, and owner are required."}), 400

    try:
        res = execute_query(
            """
            INSERT INTO dashboards (dashboard_name, department, description, owner, refresh_frequency, created_date)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (dashboard_name, department, description, owner, refresh_frequency, created_date),
        )
        created = query_one("SELECT * FROM dashboards WHERE id = %s", (res["lastrowid"],))
        created["assigned_metrics"] = []
        created["metric_count"] = 0
        created["consistent_count"] = 0
        created["inconsistent_count"] = 0
        return jsonify(created), 201
    except IntegrityError:
        return jsonify({"error": f'A dashboard named "{dashboard_name}" already exists.'}), 409
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500


@dashboard_bp.route("/api/dashboards/<int:dashboard_id>", methods=["PUT"])
def update_dashboard(dashboard_id):
    """Update dashboard metadata."""
    data = request.get_json(silent=True) or {}
    existing = query_one("SELECT * FROM dashboards WHERE id = %s", (dashboard_id,))
    if not existing:
        return jsonify({"error": "Dashboard not found"}), 404

    dashboard_name = str(data.get("dashboard_name", existing["dashboard_name"])).strip()
    department = str(data.get("department", existing["department"])).strip()
    description = str(data.get("description", existing["description"] or "")).strip()
    owner = str(data.get("owner", existing["owner"])).strip()
    refresh_frequency = str(data.get("refresh_frequency", existing["refresh_frequency"])).strip()

    if not dashboard_name or not department or not owner:
        return jsonify({"error": "dashboard_name, department, and owner are required."}), 400

    try:
        execute_query(
            """
            UPDATE dashboards
            SET dashboard_name = %s, department = %s, description = %s, owner = %s, refresh_frequency = %s
            WHERE id = %s
            """,
            (dashboard_name, department, description, owner, refresh_frequency, dashboard_id),
        )
        recompute_consistency(dashboard_id=dashboard_id)
        updated = query_one("SELECT * FROM dashboards WHERE id = %s", (dashboard_id,))
        return jsonify(updated), 200
    except IntegrityError:
        return jsonify({"error": f'A dashboard named "{dashboard_name}" already exists.'}), 409
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500


@dashboard_bp.route("/api/dashboards/<int:dashboard_id>", methods=["DELETE"])
def delete_dashboard(dashboard_id):
    """Delete a dashboard and its metric assignments."""
    try:
        existing = query_one("SELECT id FROM dashboards WHERE id = %s", (dashboard_id,))
        if not existing:
            return jsonify({"error": "Dashboard not found"}), 404
        execute_query("DELETE FROM dashboards WHERE id = %s", (dashboard_id,))
        return jsonify({"message": "Dashboard deleted successfully."}), 200
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500


@dashboard_bp.route("/api/dashboards/<int:dashboard_id>/metrics", methods=["POST"])
def assign_metric_to_dashboard(dashboard_id):
    """Assign or update a metric definition inside a dashboard and run consistency check."""
    data = request.get_json(silent=True) or {}
    metric_id = data.get("metric_id")
    dashboard_formula = str(data.get("dashboard_formula", "")).strip()
    source_table = str(data.get("source_table", "")).strip()
    transformation_step = str(data.get("transformation_step", "")).strip()
    last_updated = date.today().strftime("%Y-%m-%d")

    if not metric_id or not dashboard_formula:
        return jsonify({"error": "metric_id and dashboard_formula are required."}), 400

    try:
        dash = query_one("SELECT * FROM dashboards WHERE id = %s", (dashboard_id,))
        if not dash:
            return jsonify({"error": "Dashboard not found."}), 404

        metric = query_one("SELECT * FROM metrics WHERE id = %s", (metric_id,))
        if not metric:
            return jsonify({"error": "Metric not found."}), 404

        if not source_table:
            source_table = f"{dash['department'].lower()}_{metric['metric_name'].lower().replace(' ', '_')}_view"
        if not transformation_step:
            transformation_step = f"{dash['department']} {metric['metric_name']} Calc"

        norm = normalize_formula(dashboard_formula)
        execute_query(
            """
            INSERT INTO dashboard_metrics (
                dashboard_id, metric_id, dashboard_formula, normalized_formula,
                source_table, transformation_step, last_updated
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            ON DUPLICATE KEY UPDATE
                dashboard_formula = VALUES(dashboard_formula),
                normalized_formula = VALUES(normalized_formula),
                source_table = VALUES(source_table),
                transformation_step = VALUES(transformation_step),
                last_updated = VALUES(last_updated)
            """,
            (dashboard_id, metric_id, dashboard_formula, norm, source_table, transformation_step, last_updated),
        )

        check_results = recompute_consistency(metric_id=metric_id, dashboard_id=dashboard_id)
        return jsonify({
            "message": "Metric assigned to dashboard and consistency checked.",
            "consistency_result": check_results[0] if check_results else None,
        }), 201
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500


@dashboard_bp.route("/api/dashboards/<int:dashboard_id>/metrics/<int:metric_id>", methods=["DELETE"])
def remove_metric_from_dashboard(dashboard_id, metric_id):
    """Unassign a metric from a dashboard and remove its consistency result."""
    try:
        execute_query(
            "DELETE FROM consistency_results WHERE dashboard_id = %s AND metric_id = %s",
            (dashboard_id, metric_id),
        )
        execute_query(
            "DELETE FROM dashboard_metrics WHERE dashboard_id = %s AND metric_id = %s",
            (dashboard_id, metric_id),
        )
        return jsonify({"message": "Metric removed from dashboard."}), 200
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500
