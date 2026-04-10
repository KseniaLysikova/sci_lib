from typing import List, Literal, Optional

from pydantic import BaseModel, EmailStr, Field


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    role: str


class AccessRequestCreate(BaseModel):
    full_name: str
    email: EmailStr
    password: str
    requested_role: Literal["student", "teacher"] = "student"
    message: Optional[str] = None


class AccessRequestOut(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    requested_role: str
    message: Optional[str]
    status: Literal["pending", "approved", "rejected"]
    created_at: str


class ApproveAccessRequestBody(BaseModel):
    role: Literal["student", "teacher"] = "student"


class ArticleCard(BaseModel):
    id: int
    title: str
    authors: List[str]
    year: int
    abstract: Optional[str]
    tags: List[str]
    journal: Optional[str]
    volume: Optional[str]
    pages: Optional[str]
    doi: Optional[str]
    citations_count: int
    is_favorite: bool
    ai_processed: bool
    upload_date: str


class ArticlesListResponse(BaseModel):
    total: int
    available_tags: List[str]
    items: List[ArticleCard]


class ArticleMetadata(BaseModel):
    journal: Optional[str]
    volume: Optional[str]
    pages: Optional[str]
    doi: Optional[str]


class CitationOut(BaseModel):
    id: int
    text: str


class ArticleDetailResponse(BaseModel):
    id: int
    title: str
    authors: List[str]
    year: int
    abstract: Optional[str]
    tags: List[str]
    metadata: ArticleMetadata
    citations: List[CitationOut]
    citations_count: int
    is_favorite: bool
    ai_processed: bool
    pdf_url: Optional[str]
    bibtex: Optional[str]


class FavoritesResponse(BaseModel):
    total: int
    items: List[ArticleCard]


class UploadPdfResponse(BaseModel):
    upload_id: str
    filename: str
    ai_status: Literal["queued", "processing", "done", "failed"]


class ExtractedArticleData(BaseModel):
    title: Optional[str]
    authors: Optional[str]
    year: Optional[str]
    abstract: Optional[str]
    tags: List[str]
    journal: Optional[str]
    volume: Optional[str]
    pages: Optional[str]
    doi: Optional[str]
    ai_status: Literal["queued", "processing", "done", "failed"]


class CreateArticleRequest(BaseModel):
    upload_id: str
    title: str
    authors: str
    year: str
    abstract: str
    tags: List[str]
    journal: Optional[str]
    volume: Optional[str]
    pages: Optional[str]
    doi: Optional[str]


class CreateArticleResponse(BaseModel):
    article_id: int
    message: str


class UpdateArticleRequest(BaseModel):
    title: str
    authors: List[str]
    year: int
    abstract: Optional[str]
    tags: List[str]
    journal: Optional[str]
    volume: Optional[str]
    pages: Optional[str]
    doi: Optional[str]
    citations: List[str] = Field(default_factory=list)
    bibtex: Optional[str] = None
