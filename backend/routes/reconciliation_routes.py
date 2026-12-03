from datetime import date
from flask import Blueprint, request, jsonify
from mysql.connector import Error
from database import query_all, query_one, execute_query

reconciliation_bp = Blueprint("reconciliation", __name__)


@reconciliation_bp.route("/api/reconciliation", methods=["GET"])
def get_reconciliation():
    """Return raw reconciliation records and pivoted comparison rows across dashboards."""
    metric_id = request.args.get("metric_id", "").strip()
    period_label = request.args.get("period", "").strip()

    try:
        sql = """
            SELECT
                mr.*,
                m.metric_name,
                m.category,
                d.dashboard_name,
                d.department
            FROM metric_reconciliation mr
            INNER JOIN metrics m ON mr.metric_id = m.id
            INNER JOIN dashboards d ON mr.dashboard_id = d.id
            WHERE 1=1
        """
        params = []
        if metric_id and metric_id.isdigit():
            sql += " AND mr.metric_id = %s"
            params.append(int(metric_id))
        if period_label and period_label.lower() != "all":
            sql += " AND mr.period_label = %s"
            params.append(period_label)

        sql += " ORDER BY mr.reconciled_at DESC, m.metric_name ASC, d.id ASC"
        records = query_all(sql, tuple(params))

        # Build pivoted comparison matrix by (metric_id, period_label)
        grouped = {}
        for row in records:
            key = (row["metric_id"], row["period_label"])
            if key not in grouped:
                grouped[key] = {
                    "metric_id": row["metric_id"],
                    "metric_name": row["metric_name"],
                    "category": row["category"],
                    "period_label": row["period_label"],
                    "standard_value": row["standard_value"],
                    "reconciled_at": row["reconciled_at"],
                    "dashboards": {},
                    "max_abs_variance": 0.0,
                    "overall_status": "Matched",
                }
            entry = grouped[key]
            entry["dashboards"][row["dashboard_name"]] = {
                "record_id": row["id"],
                "dashboard_value": row["dashboard_value"],
                "variance_amount": row["variance_amount"],
                "variance_percent": row["variance_percent"],
                "status": row["reconciliation_status"],
                "notes": row["notes"],
            }
            if abs(row["variance_amount"]) > abs(entry["max_abs_variance"]):
                entry["max_abs_variance"] = row["variance_amount"]
            if row["reconciliation_status"] == "Discrepancy":
                entry["overall_status"] = "Discrepancy"

        period_rows = query_all("""
            SELECT period_label
            FROM metric_reconciliation
            GROUP BY period_label
            ORDER BY MAX(reconciled_at) DESC
        """)
        periods = [p["period_label"] for p in period_rows]

        return jsonify({
            "records": records,
            "comparison_matrix": list(grouped.values()),
            "periods": periods,
        }), 200
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500


@reconciliation_bp.route("/api/reconciliation", methods=["POST"])
def upsert_reconciliation():
    """Add or update a metric reconciliation record and compute variance automatically."""
    data = request.get_json(silent=True) or {}
    metric_id = data.get("metric_id")
    dashboard_id = data.get("dashboard_id")
    period_label = str(data.get("period_label", "")).strip()
    notes = str(data.get("notes", "")).strip()
    reconciled_at = str(data.get("reconciled_at", "")).strip() or date.today().strftime("%Y-%m-%d")

    try:
        standard_value = float(data.get("standard_value"))
        dashboard_value = float(data.get("dashboard_value"))
    except (TypeError, ValueError):
        return jsonify({"error": "standard_value and dashboard_value must be valid numbers."}), 400

    if not metric_id or not dashboard_id or not period_label:
        return jsonify({"error": "metric_id, dashboard_id, and period_label are required."}), 400

    variance_amount = round(dashboard_value - standard_value, 2)
    variance_percent = round((variance_amount / standard_value) * 100, 2) if standard_value != 0 else 0.0
    status = "Matched" if abs(variance_amount) < 0.01 else "Discrepancy"

    try:
        execute_query(
            """
            INSERT INTO metric_reconciliation (
                metric_id, dashboard_id, period_label, standard_value, dashboard_value,
                variance_amount, variance_percent, reconciliation_status, notes, reconciled_at
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            ON DUPLICATE KEY UPDATE
                standard_value = VALUES(standard_value),
                dashboard_value = VALUES(dashboard_value),
                variance_amount = VALUES(variance_amount),
                variance_percent = VALUES(variance_percent),
                reconciliation_status = VALUES(reconciliation_status),
                notes = VALUES(notes),
                reconciled_at = VALUES(reconciled_at)
            """,
            (
                metric_id,
                dashboard_id,
                period_label,
                standard_value,
                dashboard_value,
                variance_amount,
                variance_percent,
                status,
                notes,
                reconciled_at,
            ),
        )
        saved = query_one(
            """
            SELECT mr.*, m.metric_name, d.dashboard_name
            FROM metric_reconciliation mr
            INNER JOIN metrics m ON mr.metric_id = m.id
            INNER JOIN dashboards d ON mr.dashboard_id = d.id
            WHERE mr.metric_id = %s AND mr.dashboard_id = %s AND mr.period_label = %s
            """,
            (metric_id, dashboard_id, period_label),
        )
        return jsonify(saved), 201
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500


@reconciliation_bp.route("/api/reconciliation/<int:rec_id>", methods=["DELETE"])
def delete_reconciliation(rec_id):
    """Delete a reconciliation entry."""
    try:
        existing = query_one("SELECT id FROM metric_reconciliation WHERE id = %s", (rec_id,))
        if not existing:
            return jsonify({"error": "Reconciliation record not found"}), 404
        execute_query("DELETE FROM metric_reconciliation WHERE id = %s", (rec_id,))
        return jsonify({"message": "Reconciliation record deleted."}), 200
    except Error as exc:
        return jsonify({"error": f"Database error: {str(exc)}"}), 500
