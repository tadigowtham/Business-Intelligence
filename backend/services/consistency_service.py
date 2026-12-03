import re
from database import query_all, execute_query


def normalize_formula(formula: str) -> str:
    """
    Rule-based formula normalization:
    - Lowercases text and converts underscores to spaces
    - Normalizes whitespace around arithmetic operators (+, -, *, /, (, ))
    - Strips redundant outer parentheses when balanced
    """
    if not formula:
        return ""

    text = formula.strip().lower().replace("_", " ")
    # Ensure consistent spacing around operators and parentheses
    text = re.sub(r"\s*([+\-*/()])\s*", r" \1 ", text)
    text = re.sub(r"\s+", " ", text).strip()

    # Strip redundant balanced outer parentheses e.g. "( sales - discounts )"
    while text.startswith("(") and text.endswith(")"):
        depth = 0
        wraps_entire = True
        for idx, ch in enumerate(text):
            if ch == "(":
                depth += 1
            elif ch == ")":
                depth -= 1
                if depth == 0 and idx < len(text) - 1:
                    wraps_entire = False
                    break
        if wraps_entire and depth == 0:
            text = text[1:-1].strip()
        else:
            break

    return text


def extract_operands(normalized_formula: str) -> list:
    """Extract ordered operand names from a normalized formula."""
    if not normalized_formula:
        return []
    parts = re.split(r"\s*[+\-*/()]\s*", normalized_formula)
    return [part.strip() for part in parts if part.strip()]


def extract_operators(normalized_formula: str) -> list:
    """Extract ordered arithmetic operators from a normalized formula."""
    return re.findall(r"[+\-*/]", normalized_formula or "")


def _format_term(term: str) -> str:
    """Format a normalized term into Title Case for readable discrepancy messages."""
    acronyms = {"cogs": "COGS", "cac": "CAC", "aov": "AOV", "sla": "SLA"}
    words = term.split()
    formatted = []
    for word in words:
        if word in acronyms:
            formatted.append(acronyms[word])
        else:
            formatted.append(word.capitalize())
    return " ".join(formatted)


def compare_formulas(metric_name: str, dashboard_name: str, standard_formula: str, dashboard_formula: str) -> dict:
    """
    Compare a dashboard metric formula against the semantic layer standard formula
    using rule-based normalization and token difference detection.
    """
    norm_standard = normalize_formula(standard_formula)
    norm_dashboard = normalize_formula(dashboard_formula)

    if norm_standard == norm_dashboard:
        return {
            "status": "Consistent",
            "difference_found": "None",
            "explanation": f"{dashboard_name} formula matches the semantic layer standard definition.",
            "normalized_standard": norm_standard,
            "normalized_dashboard": norm_dashboard,
        }

    std_terms = extract_operands(norm_standard)
    dash_terms = extract_operands(norm_dashboard)

    missing_terms = [t for t in std_terms if t not in dash_terms]
    extra_terms = [t for t in dash_terms if t not in std_terms]

    differences = []
    explanations = []

    # Detect 1-to-1 replacements when positional terms differ
    if len(std_terms) == len(dash_terms) and missing_terms and extra_terms:
        replacements = []
        for s_term, d_term in zip(std_terms, dash_terms):
            if s_term != d_term:
                replacements.append((_format_term(s_term), _format_term(d_term)))
        if replacements:
            rep_str = "; ".join(f'Replaced "{s}" with "{d}"' for s, d in replacements)
            differences.append(rep_str)
            exp_str = "; ".join(
                f'{dashboard_name} uses "{d}" instead of standard "{s}" in {metric_name}'
                for s, d in replacements
            )
            explanations.append(exp_str + ".")
    else:
        if missing_terms:
            formatted_missing = ", ".join(_format_term(t) for t in missing_terms)
            differences.append(f"Missing term: {formatted_missing}")
            explanations.append(
                f'{dashboard_name} omits "{formatted_missing}" from the standard {metric_name} formula ({standard_formula}).'
            )

        if extra_terms:
            formatted_extra = ", ".join(_format_term(t) for t in extra_terms)
            differences.append(f"Extra term: {formatted_extra}")
            explanations.append(
                f'{dashboard_name} includes an extra "{formatted_extra}" term not present in the semantic layer standard ({standard_formula}).'
            )

    if not differences:
        std_ops = extract_operators(norm_standard)
        dash_ops = extract_operators(norm_dashboard)
        if std_ops != dash_ops:
            differences.append("Operator mismatch")
            explanations.append(
                f"{dashboard_name} uses different arithmetic operators ({' '.join(dash_ops) or 'none'}) "
                f"compared to the standard ({' '.join(std_ops) or 'none'})."
            )
        else:
            differences.append("Grouping or term order mismatch")
            explanations.append(
                f"{dashboard_name} uses different parentheses grouping or term ordering than the standard formula."
            )

    return {
        "status": "Inconsistent",
        "difference_found": "; ".join(differences),
        "explanation": " ".join(explanations),
        "normalized_standard": norm_standard,
        "normalized_dashboard": norm_dashboard,
    }


def recompute_consistency(metric_id=None, dashboard_id=None) -> list:
    """
    Recompute consistency results for all dashboard_metrics (or filtered by metric_id / dashboard_id)
    and persist them into the consistency_results table.
    """
    sql = """
        SELECT
            dm.metric_id,
            dm.dashboard_id,
            dm.dashboard_formula,
            sd.id AS semantic_definition_id,
            sd.metric_name,
            sd.standard_formula,
            d.dashboard_name
        FROM dashboard_metrics dm
        INNER JOIN semantic_definitions sd ON dm.metric_id = sd.metric_id
        INNER JOIN dashboards d ON dm.dashboard_id = d.id
        WHERE 1=1
    """
    params = []
    if metric_id is not None:
        sql += " AND dm.metric_id = %s"
        params.append(metric_id)
    if dashboard_id is not None:
        sql += " AND dm.dashboard_id = %s"
        params.append(dashboard_id)

    assignments = query_all(sql, tuple(params))

    upsert_sql = """
        INSERT INTO consistency_results (
            metric_id, dashboard_id, semantic_definition_id,
            standard_formula, dashboard_formula, status,
            difference_found, explanation, checked_at
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, NOW())
        ON DUPLICATE KEY UPDATE
            semantic_definition_id = VALUES(semantic_definition_id),
            standard_formula = VALUES(standard_formula),
            dashboard_formula = VALUES(dashboard_formula),
            status = VALUES(status),
            difference_found = VALUES(difference_found),
            explanation = VALUES(explanation),
            checked_at = NOW()
    """

    results = []
    for row in assignments:
        comparison = compare_formulas(
            metric_name=row["metric_name"],
            dashboard_name=row["dashboard_name"],
            standard_formula=row["standard_formula"],
            dashboard_formula=row["dashboard_formula"],
        )
        execute_query(
            upsert_sql,
            (
                row["metric_id"],
                row["dashboard_id"],
                row["semantic_definition_id"],
                row["standard_formula"],
                row["dashboard_formula"],
                comparison["status"],
                comparison["difference_found"],
                comparison["explanation"],
            ),
        )
        results.append({
            "metric_id": row["metric_id"],
            "metric_name": row["metric_name"],
            "dashboard_id": row["dashboard_id"],
            "dashboard_name": row["dashboard_name"],
            "standard_formula": row["standard_formula"],
            "dashboard_formula": row["dashboard_formula"],
            "status": comparison["status"],
            "difference_found": comparison["difference_found"],
            "explanation": comparison["explanation"],
        })

    return results
