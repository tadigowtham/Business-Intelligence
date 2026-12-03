from flask import Blueprint, request, jsonify
from mysql.connector import Error
from database import query_all

lineage_bp = Blueprint("lineage", __name__)


@lineage_bp.route("/api/lineage", methods=["GET"])
def get_data_lineage():
    """Return end-to-end metric lineage from source database & table to target dashboards."""
    metric_id = request.args.get("metric_id", "").strip()

    try:
        metric_sql = """
            SELECT
                m.id AS metric_id,
                m.metric_name,
                m.category,
                m.data_source,
                m.owner,
                sd.standard_formula,
                sd.data_source_table,
                sd.calculation_step,
                sd.version
            FROM metrics m
            LEFT JOIN semantic_definitions sd ON m.id = sd.metric_id
            WHERE 1=1
        """
        params = []
        if metric_id and metric_id.isdigit():
            metric_sql += " AND m.id = %s"
            params.append(int(metric_id))
        metric_sql += " ORDER BY m.id ASC"

        metrics = query_all(metric_sql, tuple(params))

        targets = query_all("""
            SELECT
                dm.metric_id,
                dm.dashboard_id,
                d.dashboard_name,
                d.department,
                dm.source_table,
                dm.transformation_step,
                dm.dashboard_formula,
                COALESCE(cr.status, 'Pending') AS consistency_status
            FROM dashboard_metrics dm
            INNER JOIN dashboards d ON dm.dashboard_id = d.id
            LEFT JOIN consistency_results cr ON dm.metric_id = cr.metric_id AND dm.dashboard_id = cr.dashboard_id
            ORDER BY d.id ASC
        """)

        targets_by_metric = {}
        for t in targets:
            targets_by_metric.setdefault(t["metric_id"], []).append(t)

        lineage_items = []
        for m in metrics:
            lineage_items.append({
                "metric_id": m["metric_id"],
                "metric_name": m["metric_name"],
                "category": m["category"],
                "version": m["version"] or "v1.0",
                "owner": m["owner"],
                "stages": {
                    "database": m["data_source"],
                    "source_table": m["data_source_table"] or f"{m['metric_name'].lower().replace(' ', '_')}_table",
                    "calculation": {
                        "step_name": m["calculation_step"] or f"{m['metric_name']} Calculation",
                        "standard_formula": m["standard_formula"] or "",
                    },
                    "dashboards": targets_by_metric.get(m["metric_id"], []),
                },
            })

        return jsonify(lineage_items), 200
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500
