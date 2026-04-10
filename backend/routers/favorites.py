from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.auth import get_current_user
from backend.db import Article, UserFavorite, get_db
from backend.schemas import FavoritesResponse
from backend.services.cache import get_json, invalidate_prefix, set_json
from backend.services.article_serializers import article_model_to_card

router = APIRouter()


@router.get("/", response_model=FavoritesResponse)
async def get_favorites(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cache_payload = {"user_id": current_user["id"]}
    cached = get_json("favorites", cache_payload)
    if cached is not None:
        return cached
    favs = db.query(UserFavorite).filter(
        UserFavorite.user_id == current_user["id"]
    ).all()
    ids = [f.article_id for f in favs]
    articles = db.query(Article).filter(Article.id.in_(ids)).all() if ids else []
    uid = current_user["id"]
    items = [article_model_to_card(a, uid, db) for a in articles]
    result = {"total": len(items), "items": items}
    set_json("favorites", result, cache_payload)
    return result


@router.post("/{article_id}")
async def add_to_favorites(
    article_id: int,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    article = db.query(Article).filter(Article.id == article_id).first()
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")
    exists = db.query(UserFavorite).filter_by(
        user_id=current_user["id"], article_id=article_id
    ).first()
    if not exists:
        db.add(UserFavorite(user_id=current_user["id"], article_id=article_id))
        db.commit()
    invalidate_prefix("favorites")
    invalidate_prefix("articles")
    invalidate_prefix("article_detail")
    return {"message": f"Article {article_id} added to favorites"}


@router.delete("/{article_id}")
async def remove_from_favorites(
    article_id: int,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    article = db.query(Article).filter(Article.id == article_id).first()
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")
    db.query(UserFavorite).filter_by(
        user_id=current_user["id"], article_id=article_id
    ).delete()
    db.commit()
    invalidate_prefix("favorites")
    invalidate_prefix("articles")
    invalidate_prefix("article_detail")
    return {"message": f"Article {article_id} removed from favorites"}
