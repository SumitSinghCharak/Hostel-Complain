"""API routes for complaint classification and dynamic category retrieval."""

from flask import Blueprint, jsonify, request
from core.classifier_service import classifier_service

classification_bp = Blueprint("classification", __name__)


@classification_bp.route("/api/categories", methods=["GET"])
def get_categories():
    """Returns all supported department categories from the active NLP model."""
    if not classifier_service.is_ready():
        return jsonify({"error": "NLP models are not available."}), 503

    categories = classifier_service.get_supported_categories()
    return jsonify({
        "status": "ok",
        "count": len(categories),
        "categories": categories,
    }), 200


@classification_bp.route("/api/classify", methods=["POST"])
def classify_complaint():
    """Predicts department category for a submitted complaint description."""
    if not classifier_service.is_ready():
        return jsonify({"error": "NLP models are not available."}), 503

    if not request.is_json:
        return jsonify({"error": "Request must be JSON."}), 400

    data = request.get_json()
    if not data or "complaint_text" not in data:
        return jsonify({"error": "Missing 'complaint_text' in request body."}), 400

    complaint_text = data.get("complaint_text")
    if not isinstance(complaint_text, str) or not complaint_text.strip():
        return jsonify({"error": "'complaint_text' must be a non-empty string."}), 400

    try:
        result = classifier_service.classify(complaint_text)
        return jsonify(result), 200
    except ValueError as val_err:
        return jsonify({"error": str(val_err)}), 400
    except Exception as err:
        return jsonify({
            "error": f"An internal error occurred during classification: {err}"
        }), 500
