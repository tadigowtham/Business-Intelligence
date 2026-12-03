from datetime import date
from flask import Blueprint, request, jsonify
from mysql.connector import Error, IntegrityError
from database import query_all, query_one, execute_query
from services.consistency_service import normalize_formula, recompute_consistency

semantic_bp = Blueprint("semantic", __name__)


@semantic_bp.route("/api/semantic-definitions", methods=["GET"])
def get_semantic_definitions():
    """Return all centralized semantic layer definitions with version & usage counts."""
    search = request.args.get("search", "").strip()
    try:
        sql = """
            SELECT
                sd.*,
                m.category,
                m.data_source,
                COUNT(DISTINCT mv.id) AS version_count,
                COUNT(DISTINCT dm.dashboard_id) AS dashboard_count
            FROM semantic_definitions sd
            INNER JOIN metrics m ON sd.metric_id = m.id
            LEFT JOIN metric_versions mv ON sd.id = mv.semantic_definition_id
            LEFT JOIN dashboard_metrics dm ON sd.metric_id = dm.metric_id
            WHERE 1=1
        """
        params = []
        if search:
            like = f"%{search}%"
            sql += " AND (sd.metric_name LIKE %s OR sd.standard_formula LIKE %s OR sd.business_rule LIKE %s OR sd.owner LIKE %s)"
            params.extend([like, like, like, like])

        sql += " GROUP BY sd.id, m.category, m.data_source ORDER BY sd.id ASC"
        rows = query_all(sql, tuple(params))
        return jsonify(rows), 200
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500


@semantic_bp.route("/api/semantic-definitions/<int:definition_id>/versions", methods=["GET"])
def get_definition_versions(definition_id):
    """Return version history for a specific semantic definition."""
    try:
        existing = query_one("SELECT id, metric_name FROM semantic_definitions WHERE id = %s", (definition_id,))
        if not existing:
            return jsonify({"error": "Semantic definition not found"}), 404
        versions = query_all(
            """
            SELECT * FROM metric_versions
            WHERE semantic_definition_id = %s
            ORDER BY changed_at DESC, id DESC
            """,
            (definition_id,),
        )
        return jsonify(versions), 200
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500


@semantic_bp.route("/api/semantic-definitions", methods=["POST"])
def create_semantic_definition():
    """Create a standard semantic definition for a metric."""
    data = request.get_json(silent=True) or {}
    metric_id = data.get("metric_id")
    standard_formula = str(data.get("standard_formula", "")).strip()
    owner = str(data.get("owner", "")).strip()
    version = str(data.get("version", "v1.0")).strip() or "v1.0"
    business_rule = str(data.get("business_rule", "")).strip()
    data_source_table = str(data.get("data_source_table", "")).strip()
    calculation_step = str(data.get("calculation_step", "")).strip()
    status = str(data.get("status", "Active")).strip() or "Active"
    updated_date = date.today().strftime("%Y-%m-%d")

    if not metric_id or not standard_formula or not owner:
        return jsonify({"error": "metric_id, standard_formula, and owner are required."}), 400

    try:
        metric = query_one("SELECT * FROM metrics WHERE id = %s", (metric_id,))
        if not metric:
            return jsonify({"error": "Referenced metric not found."}), 404

        norm = normalize_formula(standard_formula)
        if not data_source_table:
            data_source_table = f"{metric['metric_name'].lower().replace(' ', '_')}_table"
        if not calculation_step:
            calculation_step = f"{metric['metric_name']} Calculation"

        res = execute_query(
            """
            INSERT INTO semantic_definitions (
                metric_id, metric_name, standard_formula, normalized_formula,
                business_rule, data_source_table, calculation_step,
                version, owner, status, updated_date
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                metric_id,
                metric["metric_name"],
                standard_formula,
                norm,
                business_rule,
                data_source_table,
                calculation_step,
                version,
                owner,
                status,
                updated_date,
            ),
        )
        def_id = res["lastrowid"]

        execute_query(
            """
            INSERT INTO metric_versions (semantic_definition_id, metric_id, version, formula, change_summary, changed_by)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (def_id, metric_id, version, standard_formula, "Created standard semantic definition.", owner),
        )

        # Keep metrics table synchronized
        execute_query(
            "UPDATE metrics SET formula = %s, version = %s WHERE id = %s",
            (standard_formula, version, metric_id),
        )
        recompute_consistency(metric_id=metric_id)

        created = query_one("SELECT * FROM semantic_definitions WHERE id = %s", (def_id,))
        return jsonify(created), 201
    except IntegrityError:
        return jsonify({"error": "A semantic definition already exists for this metric. Edit the existing definition to create a new version."}), 409
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500


@semantic_bp.route("/api/semantic-definitions/<int:definition_id>", methods=["PUT"])
def update_semantic_definition(definition_id):
    """Update a semantic definition, record a new version, and recompute consistency."""
    data = request.get_json(silent=True) or {}
    existing = query_one("SELECT * FROM semantic_definitions WHERE id = %s", (definition_id,))
    if not existing:
        return jsonify({"error": "Semantic definition not found"}), 404

    standard_formula = str(data.get("standard_formula", existing["standard_formula"])).strip()
    business_rule = str(data.get("business_rule", existing["business_rule"] or "")).strip()
    data_source_table = str(data.get("data_source_table", existing["data_source_table"])).strip()
    calculation_step = str(data.get("calculation_step", existing["calculation_step"])).strip()
    owner = str(data.get("owner", existing["owner"])).strip()
    status = str(data.get("status", existing["status"])).strip()
    version = str(data.get("version", existing["version"])).strip()
    change_summary = str(data.get("change_summary", "")).strip()

    if not standard_formula or not owner:
        return jsonify({"error": "standard_formula and owner are required."}), 400

    # Auto-bump minor version if formula changed and caller didn't change the version string
    if standard_formula != existing["standard_formula"] and version == existing["version"]:
        try:
            major_minor = version.lstrip("v").split(".")
            major = int(major_minor[0])
            minor = int(major_minor[1]) + 1 if len(major_minor) > 1 else 1
            version = f"v{major}.{minor}"
        except (ValueError, IndexError):
            version = f"{version}.1"

    norm = normalize_formula(standard_formula)
    updated_date = date.today().strftime("%Y-%m-%d")

    try:
        execute_query(
            """
            UPDATE semantic_definitions
            SET standard_formula = %s, normalized_formula = %s, business_rule = %s,
                data_source_table = %s, calculation_step = %s, version = %s,
                owner = %s, status = %s, updated_date = %s
            WHERE id = %s
            """,
            (
                standard_formula,
                norm,
                business_rule,
                data_source_table,
                calculation_step,
                version,
                owner,
                status,
                updated_date,
                definition_id,
            ),
        )

        # Log version history whenever formula or version changes
        if standard_formula != existing["standard_formula"] or version != existing["version"] or change_summary:
            summary_text = change_summary or f"Updated standard formula to: {standard_formula}"
            execute_query(
                """
                INSERT INTO metric_versions (semantic_definition_id, metric_id, version, formula, change_summary, changed_by)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (definition_id, existing["metric_id"], version, standard_formula, summary_text, owner),
            )

        execute_query(
            "UPDATE metrics SET formula = %s, version = %s WHERE id = %s",
            (standard_formula, version, existing["metric_id"]),
        )
        recompute_consistency(metric_id=existing["metric_id"])

        updated = query_one("SELECT * FROM semantic_definitions WHERE id = %s", (definition_id,))
        return jsonify(updated), 200
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500


@semantic_bp.route("/api/semantic-definitions/<int:definition_id>", methods=["DELETE"])
def delete_semantic_definition(definition_id):
    """Delete a semantic definition."""
    try:
        existing = query_one("SELECT id FROM semantic_definitions WHERE id = %s", (definition_id,))
        if not existing:
            return jsonify({"error": "Semantic definition not found"}), 404
        execute_query("DELETE FROM semantic_definitions WHERE id = %s", (definition_id,))
        return jsonify({"message": "Semantic definition deleted."}), 200
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500
