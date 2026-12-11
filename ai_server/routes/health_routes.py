"""Health check endpoints for service diagnostics and readiness probing."""

from flask import Blueprint, jsonify
from core.classifier_service import classifier_service

health_bp = Blueprint("health", __name__)


@health_bp.route("/", methods=["GET"])
def index():
    """Returns service information and available API endpoints."""
    return jsonify({
        "service": "Hostel Complaint AI Classification API",
        "status": "online",
        "endpoints": {
            "health": "/health",
            "categories": "/api/categories",
            "classify": "/api/classify [POST]"
        }
    }), 200


@health_bp.route("/health", methods=["GET"])
def health_check():
    """Returns service health status and active category count."""
    if not classifier_service.is_ready():
        return jsonify({
            "status": "error",
            "message": "NLP models are not loaded. Run train_model.py first.",
        }), 503

    categories = classifier_service.get_supported_categories()
    return jsonify({
        "status": "ok",
        "category_count": len(categories),
    }), 200
