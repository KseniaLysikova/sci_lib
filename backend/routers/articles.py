import json
import os
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from backend import storage
from backend.auth import get_current_user, require_roles
from backend.db import Article, get_db
from backend.services.cache import get_json, invalidate_prefix, set_json
from backend.schemas import (
    ArticleDetailResponse,
    ArticlesListResponse,
    UpdateArticleRequest,
)
from backend.services.article_serializers import (
    article_model_to_card,
    article_model_to_detail,
)

router = APIRouter()


@router.get("/", response_model=ArticlesListResponse)
async def get_articles(
    search: Optional[str] = Query(None, description="Поиск по названию, авторам, тегам"),
    tag: Optional[str] = Query(None, description="Фильтр по тегу"),
    sort: Literal["recent", "year", "title"] = Query("recent", description="Сортировка"),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cache_payload = {
        "search": search,
        "tag": tag,
        "sort": sort,
        "user_id": current_user["id"],
    }
    cached = get_json("articles_list", cache_payload)
    if cached is not None:
        return cached

    filtered = list(db.query(Article).all())
    if search:
        s = search.lower()
        filtered = [
            a
            for a in filtered
            if s in a.title.lower()
            or any(s in author.lower() for author in a.authors_list())
            or any(s in t.lower() for t in a.tags_list())
        ]
    if tag and tag != "all":
        filtered = [a for a in filtered if tag in a.tags_list()]

    if sort == "recent":
        filtered = sorted(filtered, key=lambda x: x.upload_date, reverse=True)
    elif sort == "year":
        filtered = sorted(filtered, key=lambda x: x.year, reverse=True)
    elif sort == "title":
        filtered = sorted(filtered, key=lambda x: x.title)

    all_articles = db.query(Article).all()
    available_tags = sorted(
        list({tag_name for article in all_articles for tag_name in article.tags_list()})
    )
    uid = current_user["id"]
    items = [article_model_to_card(a, uid, db) for a in filtered]
    result = {"total": len(items), "available_tags": available_tags, "items": items}
    set_json("articles_list", result, cache_payload)
    return result


@router.get("/{article_id}", response_model=ArticleDetailResponse)
async def get_article(
    article_id: int,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cache_payload = {"article_id": article_id, "user_id": current_user["id"]}
    cached = get_json("article_detail", cache_payload)
    if cached is not None:
        return cached
    article = db.query(Article).filter(Article.id == article_id).first()
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")
    result = article_model_to_detail(article, current_user["id"], db)
    set_json("article_detail", result, cache_payload)
    return result


@router.put("/{article_id}", response_model=ArticleDetailResponse)
async def update_article(
    article_id: int,
    body: UpdateArticleRequest,
    current_user: dict = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    article = db.query(Article).filter(Article.id == article_id).first()
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")

    article.title = body.title
    article.authors_json = json.dumps(body.authors, ensure_ascii=False)
    article.year = body.year
    article.abstract = body.abstract
    article.tags_json = json.dumps(body.tags, ensure_ascii=False)
    article.journal = body.journal
    article.volume = body.volume
    article.pages = body.pages
    article.doi = body.doi
    clean_cites = [t.strip() for t in body.citations if t and str(t).strip()]
    article.citations_json = json.dumps(
        [{"id": i + 1, "text": t} for i, t in enumerate(clean_cites)],
        ensure_ascii=False,
    )
    bt = body.bibtex.strip() if body.bibtex else ""
    article.bibtex = bt if bt else None
    db.commit()
    db.refresh(article)
    invalidate_prefix("articles")
    invalidate_prefix("article_detail")
    invalidate_prefix("favorites")
    return article_model_to_detail(article, current_user["id"], db)


@router.delete("/{article_id}")
async def delete_article(
    article_id: int,
    current_user: dict = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    article = db.query(Article).filter(Article.id == article_id).first()
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")
    if article.pdf_s3_key:
        storage.delete_file(article.pdf_s3_key)
    db.delete(article)
    db.commit()
    invalidate_prefix("articles")
    invalidate_prefix("article_detail")
    invalidate_prefix("favorites")
    return {"message": f"Article {article_id} deleted successfully"}


@router.get("/{article_id}/pdf")
async def download_pdf(
    article_id: int,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    article = db.query(Article).filter(Article.id == article_id).first()
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")
    if not article.pdf_s3_key:
        raise HTTPException(status_code=404, detail="PDF not found for this article")
    abs_path = storage.rel_to_abs(article.pdf_s3_key)
    if not os.path.isfile(abs_path):
        raise HTTPException(status_code=404, detail="PDF file does not exist on disk")
    pdf_filename = article.pdf_filename or f"article_{article_id}.pdf"
    return FileResponse(path=abs_path, media_type="application/pdf", filename=pdf_filename)


@router.get("/{article_id}/bibtex")
async def get_bibtex(
    article_id: int,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    article = db.query(Article).filter(Article.id == article_id).first()
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")
    return {"article_id": article_id, "bibtex": article.bibtex or ""}
