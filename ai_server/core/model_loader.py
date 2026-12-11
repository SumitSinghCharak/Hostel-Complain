"""Model loader utility for deserializing and caching trained machine learning artifacts."""

import warnings
from pathlib import Path
from typing import List, Optional

import joblib
import numpy as np
import scipy.sparse as sp
from sklearn.exceptions import InconsistentVersionWarning

from config import CLASSIFIER_PATH, VECTORIZER_PATH

# Suppress serialization version warnings across different scikit-learn runtimes
warnings.filterwarnings("ignore", category=InconsistentVersionWarning)


class ModelLoader:
    """Manages loading and version compatibility for serialized ML models."""

    def __init__(
        self,
        classifier_path: Path = CLASSIFIER_PATH,
        vectorizer_path: Path = VECTORIZER_PATH,
    ):
        self.classifier_path = Path(classifier_path)
        self.vectorizer_path = Path(vectorizer_path)
        self._classifier = None
        self._vectorizer = None
        self._is_loaded = False

    def load(self) -> bool:
        """Loads and prepares the classifier and vectorizer from disk.

        Returns:
            bool: True if both models are successfully loaded and validated.
        """
        if not self.classifier_path.exists() or not self.vectorizer_path.exists():
            return False

        try:
            with warnings.catch_warnings():
                warnings.simplefilter("ignore", InconsistentVersionWarning)
                self._classifier = joblib.load(self.classifier_path)
                self._vectorizer = joblib.load(self.vectorizer_path)

            self._ensure_compatibility()
            self._is_loaded = True
            return True
        except Exception:
            self._classifier = None
            self._vectorizer = None
            self._is_loaded = False
            return False

    def _ensure_compatibility(self) -> None:
        """Applies backward-compatibility patch for scikit-learn sparse representation."""
        if hasattr(self._vectorizer, "_tfidf") and hasattr(
            self._vectorizer._tfidf, "__dict__"
        ):
            tfidf_dict = self._vectorizer._tfidf.__dict__
            if "idf_" in tfidf_dict and not hasattr(
                self._vectorizer._tfidf, "_idf_diag"
            ):
                idf_arr = tfidf_dict["idf_"]
                self._vectorizer._tfidf._idf_diag = sp.diags(
                    idf_arr,
                    offsets=0,
                    shape=(len(idf_arr), len(idf_arr)),
                    format="csr",
                    dtype=np.float64,
                )

    @property
    def is_loaded(self) -> bool:
        """Checks whether models are loaded and ready for inference.
        
        Attempts lazy loading on first access if not explicitly preloaded.
        """
        if not self._is_loaded:
            self.load()

        return (
            self._is_loaded
            and self._classifier is not None
            and self._vectorizer is not None
        )

    @property
    def classifier(self):
        """Returns the loaded classifier estimator."""
        return self._classifier

    @property
    def vectorizer(self):
        """Returns the loaded TF-IDF vectorizer."""
        return self._vectorizer

    @property
    def categories(self) -> List[str]:
        """Returns a sorted list of class labels supported by the classifier."""
        if self._classifier is None or not hasattr(self._classifier, "classes_"):
            return []
        return sorted(list(self._classifier.classes_))


# Singleton instance shared across the application
model_loader = ModelLoader()
