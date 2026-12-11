"""Model training and artifact serialization pipeline for hostel complaint routing."""

from pathlib import Path
from typing import Tuple

import joblib
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import train_test_split

import config


def load_dataset(dataset_path: Path) -> pd.DataFrame:
    """Loads and validates the complaint training dataset.

    Args:
        dataset_path: Path to the CSV dataset.

    Returns:
        pd.DataFrame containing 'complaint' and 'category' columns.

    Raises:
        FileNotFoundError: If the CSV file does not exist.
        ValueError: If required columns are missing.
    """
    if not dataset_path.exists():
        raise FileNotFoundError(f"Dataset not found at: {dataset_path}")

    df = pd.read_csv(dataset_path)
    required_cols = {"complaint", "category"}
    if not required_cols.issubset(df.columns):
        raise ValueError(f"Dataset must contain columns: {required_cols}")

    return df.dropna(subset=["complaint", "category"])


def train(
    dataset_path: Path = config.DATASET_PATH,
    classifier_path: Path = config.CLASSIFIER_PATH,
    vectorizer_path: Path = config.VECTORIZER_PATH,
) -> Tuple[LogisticRegression, TfidfVectorizer]:
    """Trains TF-IDF vectorizer and Logistic Regression classifier on complaints dataset.

    Evaluates on a hold-out test split, fits on full dataset for maximum deployment
    accuracy, and exports serialized joblib artifacts.
    """
    print(f"Loading dataset from: {dataset_path}")
    df = load_dataset(dataset_path)
    print(f"Loaded {len(df)} records across {df['category'].nunique()} categories.")

    X = df["complaint"]
    y = df["category"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    # Feature extraction with word unigrams and bigrams
    vectorizer = TfidfVectorizer(
        stop_words="english",
        max_features=3000,
        ngram_range=(1, 2),
    )
    X_train_tfidf = vectorizer.fit_transform(X_train)
    X_test_tfidf = vectorizer.transform(X_test)

    # Train model on training split for evaluation
    classifier = LogisticRegression(random_state=42, max_iter=1000)
    classifier.fit(X_train_tfidf, y_train)

    test_preds = classifier.predict(X_test_tfidf)
    acc = accuracy_score(y_test, test_preds)
    print(f"\nHoldout Test Accuracy: {acc:.4f}")
    print("\nClassification Report (Evaluation Split):")
    print(classification_report(y_test, test_preds, zero_division=0))

    # Retrain on full dataset before export for maximum vocabulary and category coverage
    print("Fitting model on full dataset for production export...")
    X_full_tfidf = vectorizer.fit_transform(X)
    classifier.fit(X_full_tfidf, y)

    # Ensure target models directory exists
    classifier_path.parent.mkdir(parents=True, exist_ok=True)
    vectorizer_path.parent.mkdir(parents=True, exist_ok=True)

    joblib.dump(classifier, classifier_path)
    joblib.dump(vectorizer, vectorizer_path)
    print(f"Successfully saved classifier to: {classifier_path}")
    print(f"Successfully saved vectorizer to: {vectorizer_path}")

    return classifier, vectorizer


if __name__ == "__main__":
    train()
