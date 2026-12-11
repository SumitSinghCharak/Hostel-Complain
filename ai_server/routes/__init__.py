"""Routes package grouping modular Flask blueprints for the AI API."""

from routes.health_routes import health_bp
from routes.classification_routes import classification_bp

__all__ = ["health_bp", "classification_bp"]
