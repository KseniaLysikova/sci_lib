from datetime import datetime
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.auth import get_user_by_email, hash_password, require_roles
from backend.db import AccessRequest as DBAccessRequest
from backend.db import User, get_db
from backend.schemas import (
    AccessRequestCreate,
    AccessRequestOut,
    ApproveAccessRequestBody,
)

router = APIRouter()


@router.post("/", response_model=AccessRequestOut, status_code=201)
async def create_access_request(
    body: AccessRequestCreate,
    db: Session = Depends(get_db),
):
    if get_user_by_email(db, body.email):
        raise HTTPException(status_code=400, detail="User with this email already exists")

    existing_request = (
        db.query(DBAccessRequest)
        .filter(DBAccessRequest.email == body.email, DBAccessRequest.status == "pending")
        .first()
    )
    if existing_request:
        raise HTTPException(status_code=400, detail="Pending access request already exists")

    req = DBAccessRequest(
        full_name=body.full_name,
        email=body.email,
        password_plain=body.password,
        requested_role=body.requested_role,
        message=body.message,
        status="pending",
        created_at=datetime.now().strftime("%Y-%m-%d %H:%M"),
    )
    db.add(req)
    db.commit()
    db.refresh(req)
    return {
        "id": req.id,
        "full_name": req.full_name,
        "email": req.email,
        "requested_role": req.requested_role,
        "message": req.message,
        "status": req.status,
        "created_at": req.created_at,
    }


@router.get("/", response_model=List[AccessRequestOut])
async def get_access_requests(
    current_user: dict = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    rows = db.query(DBAccessRequest).order_by(DBAccessRequest.id.desc()).all()
    return [
        {
            "id": r.id,
            "full_name": r.full_name,
            "email": r.email,
            "requested_role": r.requested_role,
            "message": r.message,
            "status": r.status,
            "created_at": r.created_at,
        }
        for r in rows
    ]


@router.post("/{request_id}/approve")
async def approve_access_request(
    request_id: int,
    body: ApproveAccessRequestBody,
    current_user: dict = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    req = db.query(DBAccessRequest).filter(DBAccessRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Access request not found")
    if req.status != "pending":
        raise HTTPException(status_code=400, detail="Access request already processed")
    if get_user_by_email(db, req.email):
        raise HTTPException(status_code=400, detail="User already exists")

    new_user = User(
        full_name=req.full_name,
        email=req.email,
        role=body.role,
        hashed_password=hash_password(req.password_plain),
        is_blocked=False,
    )
    db.add(new_user)
    req.status = "approved"
    db.commit()
    db.refresh(new_user)
    return {
        "message": f"Access request {request_id} approved",
        "user_id": new_user.id,
        "role": body.role,
    }


@router.post("/{request_id}/reject")
async def reject_access_request(
    request_id: int,
    current_user: dict = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    req = db.query(DBAccessRequest).filter(DBAccessRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Access request not found")
    if req.status != "pending":
        raise HTTPException(status_code=400, detail="Access request already processed")
    req.status = "rejected"
    db.commit()
    return {"message": f"Access request {request_id} rejected"}
