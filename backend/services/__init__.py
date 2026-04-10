"""Service package.

Avoid eager imports here: some services (e.g. ai_extractor) require heavy
optional ML dependencies that are not installed in the API-only container.
"""

__all__ = ["ai_extractor", "article_serializers", "startup", "upload_helpers"]
