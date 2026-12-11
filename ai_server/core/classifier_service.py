"""Domain service providing complaint classification and category management."""

from typing import Dict, List, Optional
from core.model_loader import ModelLoader, model_loader


class ClassifierService:
    """Encapsulates natural language prediction and categorization logic."""

    def __init__(self, loader: ModelLoader = model_loader):
        self.loader = loader

    def is_ready(self) -> bool:
        """Checks if the underlying classification models are operational."""
        return self.loader.is_loaded

    def get_supported_categories(self) -> List[str]:
        """Retrieves sorted unique category names recognized by the trained model."""
        if not self.is_ready():
            return []
        return self.loader.categories

    def classify(self, text: str) -> Optional[Dict[str, str]]:
        """Predicts the target department for the given complaint description.

        Args:
            text: Raw complaint text string.

        Returns:
            Dict containing department_name and category, or None if models not ready.

        Raises:
            ValueError: If text is empty or non-string.
        """
        if not self.is_ready():
            return None

        clean_text = text.strip() if isinstance(text, str) else ""
        if not clean_text:
            raise ValueError("Complaint text must be a non-empty string.")

        features = self.loader.vectorizer.transform([clean_text])
        prediction = self.loader.classifier.predict(features)
        department_name = str(prediction[0]).strip()

        return {
            "department_name": department_name,
            "category": department_name,
        }


# Singleton service instance
classifier_service = ClassifierService()
