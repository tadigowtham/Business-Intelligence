from datetime import date
from flask import Blueprint, request, jsonify
from mysql.connector import Error, IntegrityError
from database import query_all, query_one, execute_query
from services.consistency_service import normalize_formula, recompute_consistency

metric_bp = Blueprint("metrics", __name__)


@metric_bp.route("/api/metrics", methods=["GET"])
def get_metrics():
    """List all metrics with optional search and category filters."""
    search = request.args.get("search", "").strip()
    category = request.args.get("category", "").strip()

    try:
        sql = """
            SELECT
                m.*,
                sd.standard_formula,
                sd.status AS semantic_status,
                COUNT(DISTINCT dm.dashboard_id) AS dashboard_count,
                COALESCE(SUM(CASE WHEN cr.status = 'Inconsistent' THEN 1 ELSE 0 END), 0) AS inconsistency_count
            FROM metrics m
            LEFT JOIN semantic_definitions sd ON m.id = sd.metric_id
            LEFT JOIN dashboard_metrics dm ON m.id = dm.metric_id
            LEFT JOIN consistency_results cr ON m.id = cr.metric_id
            WHERE 1=1
        """
        params = []
        if search:
            like = f"%{search}%"
            sql += " AND (m.metric_name LIKE %s OR m.description LIKE %s OR m.formula LIKE %s OR m.owner LIKE %s OR m.data_source LIKE %s)"
            params.extend([like, like, like, like, like])
        if category and category.lower() != "all":
            sql += " AND m.category = %s"
            params.append(category)

        sql += " GROUP BY m.id, sd.standard_formula, sd.status ORDER BY m.id ASC"
        rows = query_all(sql, tuple(params))
        for r in rows:
            r["inconsistency_count"] = int(r["inconsistency_count"] or 0)
        return jsonify(rows), 200
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500


@metric_bp.route("/api/metrics/<int:metric_id>", methods=["GET"])
def get_metric(metric_id):
    """Fetch a single metric by ID."""
    try:
        metric = query_one("SELECT * FROM metrics WHERE id = %s", (metric_id,))
        if not metric:
            return jsonify({"error": "Metric not found"}), 404
        return jsonify(metric), 200
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500


@metric_bp.route("/api/metrics", methods=["POST"])
def create_metric():
    """Create a new metric and register its initial semantic layer definition."""
    data = request.get_json(silent=True) or {}
    required_fields = ["metric_name", "description", "formula", "category", "data_source", "owner"]
    missing = [f for f in required_fields if not str(data.get(f, "")).strip()]
    if missing:
        return jsonify({"error": f"Missing required fields: {', '.join(missing)}"}), 400

    metric_name = data["metric_name"].strip()
    description = data["description"].strip()
    formula = data["formula"].strip()
    category = data["category"].strip()
    data_source = data["data_source"].strip()
    owner = data["owner"].strip()
    version = str(data.get("version", "v1.0")).strip() or "v1.0"
    created_date = str(data.get("created_date", "")).strip() or date.today().strftime("%Y-%m-%d")

    try:
        res = execute_query(
            """
            INSERT INTO metrics (metric_name, description, formula, category, data_source, owner, version, created_date)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (metric_name, description, formula, category, data_source, owner, version, created_date),
        )
        metric_id = res["lastrowid"]

        # Automatically create a baseline Semantic Layer definition & initial version entry
        norm = normalize_formula(formula)
        source_table = str(data.get("data_source_table", "")).strip() or f"{metric_name.lower().replace(' ', '_')}_table"
        calc_step = str(data.get("calculation_step", "")).strip() or f"{metric_name} Calculation"
        sem_res = execute_query(
            """
            INSERT INTO semantic_definitions (
                metric_id, metric_name, standard_formula, normalized_formula,
                business_rule, data_source_table, calculation_step,
                version, owner, status, updated_date
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'Active', %s)
            """,
            (
                metric_id,
                metric_name,
                formula,
                norm,
                description,
                source_table,
                calc_step,
                version,
                owner,
                created_date,
            ),
        )
        execute_query(
            """
            INSERT INTO metric_versions (semantic_definition_id, metric_id, version, formula, change_summary, changed_by)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (sem_res["lastrowid"], metric_id, version, formula, "Initial metric registration.", owner),
        )

        created = query_one("SELECT * FROM metrics WHERE id = %s", (metric_id,))
        return jsonify(created), 201
    except IntegrityError:
        return jsonify({"error": f'A metric named "{metric_name}" already exists.'}), 409
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500


@metric_bp.route("/api/metrics/<int:metric_id>", methods=["PUT"])
def update_metric(metric_id):
    """Update an existing metric and keep semantic metadata synchronized."""
    data = request.get_json(silent=True) or {}
    existing = query_one("SELECT * FROM metrics WHERE id = %s", (metric_id,))
    if not existing:
        return jsonify({"error": "Metric not found"}), 404

    metric_name = str(data.get("metric_name", existing["metric_name"])).strip()
    description = str(data.get("description", existing["description"])).strip()
    formula = str(data.get("formula", existing["formula"])).strip()
    category = str(data.get("category", existing["category"])).strip()
    data_source = str(data.get("data_source", existing["data_source"])).strip()
    owner = str(data.get("owner", existing["owner"])).strip()
    version = str(data.get("version", existing["version"])).strip()
    created_date = str(data.get("created_date", existing["created_date"])).strip()

    if not all([metric_name, description, formula, category, data_source, owner]):
        return jsonify({"error": "All metric fields must be non-empty."}), 400

    try:
        execute_query(
            """
            UPDATE metrics
            SET metric_name = %s, description = %s, formula = %s, category = %s,
                data_source = %s, owner = %s, version = %s, created_date = %s
            WHERE id = %s
            """,
            (metric_name, description, formula, category, data_source, owner, version, created_date, metric_id),
        )

        # Keep semantic_definitions synced if formula or version changed
        sem = query_one("SELECT * FROM semantic_definitions WHERE metric_id = %s", (metric_id,))
        if sem:
            norm = normalize_formula(formula)
            formula_changed = sem["standard_formula"] != formula or sem["version"] != version
            execute_query(
                """
                UPDATE semantic_definitions
                SET metric_name = %s, standard_formula = %s, normalized_formula = %s,
                    owner = %s, version = %s, updated_date = CURDATE()
                WHERE id = %s
                """,
                (metric_name, formula, norm, owner, version, sem["id"]),
            )
            if formula_changed:
                execute_query(
                    """
                    INSERT INTO metric_versions (semantic_definition_id, metric_id, version, formula, change_summary, changed_by)
                    VALUES (%s, %s, %s, %s, %s, %s)
                    """,
                    (sem["id"], metric_id, version, formula, "Updated from Metric Registry.", owner),
                )
            recompute_consistency(metric_id=metric_id)

        updated = query_one("SELECT * FROM metrics WHERE id = %s", (metric_id,))
        return jsonify(updated), 200
    except IntegrityError:
        return jsonify({"error": f'A metric named "{metric_name}" already exists.'}), 409
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500


@metric_bp.route("/api/metrics/<int:metric_id>", methods=["DELETE"])
def delete_metric(metric_id):
    """Delete a metric and its cascading records."""
    try:
        existing = query_one("SELECT id FROM metrics WHERE id = %s", (metric_id,))
        if not existing:
            return jsonify({"error": "Metric not found"}), 404
        execute_query("DELETE FROM metrics WHERE id = %s", (metric_id,))
        return jsonify({"message": "Metric deleted successfully."}), 200
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500
