"""Application factory and main entry point for the Flask AI NLP service."""

from flask import Flask, jsonify
from flask_cors import CORS

import config
from core.model_loader import model_loader
from routes.classification_routes import classification_bp
from routes.health_routes import health_bp


def create_app() -> Flask:
    """Creates and configures the Flask application instance."""
    app = Flask(__name__)
    CORS(app)

    model_loader.load()

    app.register_blueprint(health_bp)
    app.register_blueprint(classification_bp)

    @app.errorhandler(404)
    def handle_not_found(error):
        return jsonify({"error": "Resource not found."}), 404

    @app.errorhandler(500)
    def handle_server_error(error):
        return jsonify({"error": "Internal server error."}), 500

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host=config.HOST, port=config.PORT, debug=config.DEBUG)
