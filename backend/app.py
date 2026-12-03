import os
from flask import Flask, jsonify
from flask_cors import CORS
from dotenv import load_dotenv

from database import check_db_health
from routes.overview_routes import overview_bp
from routes.metric_routes import metric_bp
from routes.semantic_routes import semantic_bp
from routes.dashboard_routes import dashboard_bp
from routes.consistency_routes import consistency_bp
from routes.lineage_routes import lineage_bp
from routes.reconciliation_routes import reconciliation_bp

load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))


def create_app():
    """Initialize and configure the Flask application."""
    app = Flask(__name__)
    CORS(app, resources={r"/api/*": {"origins": "*"}})

    # Register modular API blueprints
    app.register_blueprint(overview_bp)
    app.register_blueprint(metric_bp)
    app.register_blueprint(semantic_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(consistency_bp)
    app.register_blueprint(lineage_bp)
    app.register_blueprint(reconciliation_bp)

    @app.route("/api/health", methods=["GET"])
    def health_check():
        db_ok, db_msg = check_db_health()
        status_code = 200 if db_ok else 503
        return jsonify({
            "status": "ok" if db_ok else "degraded",
            "database_connected": db_ok,
            "message": db_msg,
        }), status_code

    @app.errorhandler(404)
    def not_found(_err):
        return jsonify({"error": "Requested endpoint not found."}), 404

    @app.errorhandler(500)
    def server_error(_err):
        return jsonify({"error": "Internal server error."}), 500

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.getenv("FLASK_PORT", "5000"))
    debug = os.getenv("FLASK_DEBUG", "True").lower() == "true"
    app.run(host="0.0.0.0", port=port, debug=debug)
