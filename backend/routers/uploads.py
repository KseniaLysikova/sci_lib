import json
from datetime import datetime
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from redis.exceptions import RedisError
from sqlalchemy.orm import Session

from backend import storage
from backend.auth import require_roles
from backend.db import Article, PendingUpload, get_db
from backend.schemas import (
    CreateArticleRequest,
    CreateArticleResponse,
    ExtractedArticleData,
    UploadPdfResponse,
)
from backend.services.cache import invalidate_prefix
from backend.services.task_queue import enqueue_ml_extraction, queue_available
from backend.services.upload_helpers import empty_extracted_failed

router = APIRouter()


@router.post("/pdf", response_model=UploadPdfResponse)
async def upload_pdf(
    file: UploadFile = File(...),
    current_user: dict = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required")
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")
    if not queue_available():
        raise HTTPException(
            status_code=503,
            detail="ML queue is unavailable. Check Redis connection.",
        )

    content = await file.read()
    upload_id = f"upload_{uuid4().hex}"
    stored_name = storage.save_bytes(content, f"{upload_id}.pdf")
    pu = PendingUpload(
        upload_id=upload_id,
        s3_key=stored_name,
        filename=file.filename,
        uploaded_by_email=current_user["email"],
        ai_status="queued",
    )
    db.add(pu)
    db.commit()
    try:
        enqueue_ml_extraction(upload_id)
    except RedisError:
        upload.ai_status = "failed"
        upload.extracted_json = json.dumps(
            empty_extracted_failed(), ensure_ascii=False
        )
        db.commit()
        raise HTTPException(
            status_code=503,
            detail="Failed to enqueue ML job. Check Redis connection.",
        )
    return {"upload_id": upload_id, "filename": file.filename, "ai_status": "queued"}


@router.get("/{upload_id}", response_model=ExtractedArticleData)
async def get_upload_result(
    upload_id: str,
    current_user: dict = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    upload = db.query(PendingUpload).filter(PendingUpload.upload_id == upload_id).first()
    if not upload:
        raise HTTPException(status_code=404, detail="Upload not found")

    if upload.extracted_json:
        data = json.loads(upload.extracted_json)
        return {**data, "ai_status": upload.ai_status}
    return {**empty_extracted_failed(), "ai_status": upload.ai_status}


@router.post("/articles", response_model=CreateArticleResponse)
async def create_article(
    body: CreateArticleRequest,
    current_user: dict = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    upload = db.query(PendingUpload).filter(PendingUpload.upload_id == body.upload_id).first()
    if not upload:
        raise HTTPException(status_code=404, detail="Upload not found")

    authors_list = [a.strip() for a in body.authors.split(",") if a.strip()]
    new_article = Article(
        title=body.title,
        authors_json=json.dumps(authors_list, ensure_ascii=False),
        year=int(body.year),
        abstract=body.abstract,
        tags_json=json.dumps(body.tags, ensure_ascii=False),
        journal=body.journal,
        volume=body.volume,
        pages=body.pages,
        doi=body.doi,
        citations_json=json.dumps([], ensure_ascii=False),
        bibtex=None,
        ai_processed=True,
        upload_date=datetime.now().strftime("%Y-%m-%d"),
        pdf_s3_key=upload.s3_key,
        pdf_filename=upload.filename,
    )
    db.add(new_article)
    db.delete(upload)
    db.commit()
    db.refresh(new_article)
    invalidate_prefix("articles")
    invalidate_prefix("favorites")
    return {"article_id": new_article.id, "message": "Article created successfully"}
