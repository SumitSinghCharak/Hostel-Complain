"""Configuration module for the AI Complaint Classification service."""

import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
MODELS_DIR = BASE_DIR / "models"

DATASET_PATH = DATA_DIR / "hostel_complaints.csv"
CLASSIFIER_PATH = MODELS_DIR / "hostel_complaint_classifier.pkl"
VECTORIZER_PATH = MODELS_DIR / "hostel_tfidf_vectorizer.pkl"

HOST = os.getenv("AI_SERVER_HOST", "0.0.0.0")
PORT = int(os.getenv("AI_SERVER_PORT", "5000"))
DEBUG = os.getenv("FLASK_DEBUG", "false").lower() in ("true", "1", "yes")
