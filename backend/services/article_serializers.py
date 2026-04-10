from sqlalchemy.orm import Session

from backend.db import Article, UserFavorite


def article_model_to_card(article: Article, user_id: int, db: Session) -> dict:
    fav = (
        db.query(UserFavorite)
        .filter_by(user_id=user_id, article_id=article.id)
        .first()
    )
    cites = article.citations_list()
    return {
        "id": article.id,
        "title": article.title,
        "authors": article.authors_list(),
        "year": article.year,
        "abstract": article.abstract,
        "tags": article.tags_list(),
        "journal": article.journal,
        "volume": article.volume,
        "pages": article.pages,
        "doi": article.doi,
        "citations_count": len(cites),
        "is_favorite": fav is not None,
        "ai_processed": article.ai_processed,
        "upload_date": article.upload_date,
    }


def article_model_to_detail(
    article: Article,
    user_id: int,
    db: Session,
) -> dict:
    fav = (
        db.query(UserFavorite)
        .filter_by(user_id=user_id, article_id=article.id)
        .first()
    )
    cites = article.citations_list()
    return {
        "id": article.id,
        "title": article.title,
        "authors": article.authors_list(),
        "year": article.year,
        "abstract": article.abstract,
        "tags": article.tags_list(),
        "metadata": {
            "journal": article.journal,
            "volume": article.volume,
            "pages": article.pages,
            "doi": article.doi,
        },
        "citations": cites,
        "citations_count": len(cites),
        "is_favorite": fav is not None,
        "ai_processed": article.ai_processed,
        "pdf_url": (
            f"/api/articles/{article.id}/pdf" if article.pdf_s3_key else None
        ),
        "bibtex": article.bibtex,
    }
