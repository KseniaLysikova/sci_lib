"""SQLite + SQLAlchemy: пользователи, статьи, заявки, избранное, временные загрузки."""
import json
import os
from datetime import datetime
from typing import Generator, List, Optional

from sqlalchemy import (
    Boolean,
    Column,
    ForeignKey,
    Integer,
    String,
    Text,
    create_engine,
)
from sqlalchemy.orm import Session, declarative_base, relationship, sessionmaker

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./data/library.db")

connect_args = {}
if DATABASE_URL.startswith("sqlite"):
    connect_args["check_same_thread"] = False

engine = create_engine(DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, autoincrement=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    full_name = Column(String(255), nullable=False)
    role = Column(String(32), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    is_blocked = Column(Boolean, default=False, nullable=False)

    favorites = relationship("UserFavorite", back_populates="user", cascade="all, delete-orphan")


class AccessRequest(Base):
    __tablename__ = "access_requests"

    id = Column(Integer, primary_key=True, autoincrement=True)
    full_name = Column(String(255), nullable=False)
    email = Column(String(255), nullable=False)
    password_plain = Column(String(255), nullable=False)
    requested_role = Column(String(32), nullable=False)
    message = Column(Text, nullable=True)
    status = Column(String(32), nullable=False, default="pending")
    created_at = Column(String(32), nullable=False)


class Article(Base):
    __tablename__ = "articles"

    id = Column(Integer, primary_key=True, autoincrement=True)
    title = Column(String(1000), nullable=False)
    authors_json = Column(Text, nullable=False, default="[]")
    year = Column(Integer, nullable=False)
    abstract = Column(Text, nullable=True)
    tags_json = Column(Text, nullable=False, default="[]")
    journal = Column(String(500), nullable=True)
    volume = Column(String(64), nullable=True)
    pages = Column(String(64), nullable=True)
    doi = Column(String(255), nullable=True)
    citations_json = Column(Text, nullable=False, default="[]")
    bibtex = Column(Text, nullable=True)
    ai_processed = Column(Boolean, default=True, nullable=False)
    upload_date = Column(String(32), nullable=False)
    pdf_s3_key = Column(String(1024), nullable=True)
    pdf_filename = Column(String(512), nullable=True)

    favorited_by = relationship("UserFavorite", back_populates="article", cascade="all, delete-orphan")

    def authors_list(self) -> List[str]:
        try:
            return json.loads(self.authors_json) or []
        except json.JSONDecodeError:
            return []

    def tags_list(self) -> List[str]:
        try:
            return json.loads(self.tags_json) or []
        except json.JSONDecodeError:
            return []

    def citations_list(self) -> List[dict]:
        try:
            return json.loads(self.citations_json) or []
        except json.JSONDecodeError:
            return []


class UserFavorite(Base):
    __tablename__ = "user_favorites"

    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    article_id = Column(Integer, ForeignKey("articles.id", ondelete="CASCADE"), primary_key=True)

    user = relationship("User", back_populates="favorites")
    article = relationship("Article", back_populates="favorited_by")


class PendingUpload(Base):
    __tablename__ = "pending_uploads"

    upload_id = Column(String(64), primary_key=True)
    s3_key = Column(String(1024), nullable=False)
    filename = Column(String(512), nullable=False)
    uploaded_by_email = Column(String(255), nullable=False)
    extracted_json = Column(Text, nullable=True)
    ai_status = Column(String(32), nullable=False, default="processing")


def init_db() -> None:
    if DATABASE_URL.startswith("sqlite"):
        raw = DATABASE_URL.replace("sqlite:///", "")
        if raw and raw != ":memory:":
            abs_path = os.path.abspath(raw)
            dirpath = os.path.dirname(abs_path)
            if dirpath:
                os.makedirs(dirpath, exist_ok=True)
    Base.metadata.create_all(bind=engine)


def _table_empty(session: Session, model) -> bool:
    return session.query(model).first() is None


def seed_demo_users(session: Session, hash_password_fn) -> None:
    if not _table_empty(session, User):
        return
    demo = [
        ("student@example.com", "Иван Иванов", "student", "123"),
        ("teacher@example.com", "Анна Петрова", "teacher", "123"),
        ("admin@example.com", "Администратор", "admin", "123"),
    ]
    for email, name, role, pwd in demo:
        session.add(
            User(
                email=email,
                full_name=name,
                role=role,
                hashed_password=hash_password_fn(pwd),
                is_blocked=False,
            )
        )
    session.commit()


def seed_demo_articles(session: Session) -> None:
    if not _table_empty(session, Article):
        return
    a1 = Article(
        title="Квантовые вычисления в криптографии: современные подходы",
        authors_json=json.dumps(["Иванов А.П.", "Петрова М.С.", "Сидоров В.К."], ensure_ascii=False),
        year=2024,
        abstract="В данной работе рассматриваются современные методы применения квантовых вычислений в области криптографии.",
        tags_json=json.dumps(["квантовые вычисления", "криптография", "безопасность", "алгоритмы"], ensure_ascii=False),
        journal="Вестник компьютерных наук",
        volume="15",
        pages="23-45",
        doi="10.1234/vkn.2024.15.023",
        citations_json=json.dumps(
            [
                {
                    "id": 1,
                    "text": "Квантовые алгоритмы открывают новые возможности в системах защищенной передачи данных.",
                }
            ],
            ensure_ascii=False,
        ),
        bibtex="@article{ivanov2024quantum, title={Квантовые вычисления в криптографии: современные подходы}}",
        ai_processed=True,
        upload_date="2024-12-10",
        pdf_s3_key=None,
        pdf_filename=None,
    )
    a2 = Article(
        title="Оптимизация энергопотребления в распределенных системах",
        authors_json=json.dumps(["Новиков П.Р.", "Белова А.Н.", "Григорьев К.М."], ensure_ascii=False),
        year=2024,
        abstract="Предложен новый подход к оптимизации энергопотребления в крупномасштабных распределенных вычислительных системах.",
        tags_json=json.dumps(["распределенные системы", "энергоэффективность", "оптимизация", "зеленые технологии"], ensure_ascii=False),
        journal="Системы и технологии",
        volume="22",
        pages="67-89",
        doi="10.9012/sit.2024.22.067",
        citations_json=json.dumps([], ensure_ascii=False),
        bibtex=None,
        ai_processed=True,
        upload_date="2024-11-25",
        pdf_s3_key=None,
        pdf_filename=None,
    )
    session.add(a1)
    session.add(a2)
    session.flush()
    student = session.query(User).filter(User.email == "student@example.com").first()
    if student:
        session.add(UserFavorite(user_id=student.id, article_id=a1.id))
    session.commit()


def seed_if_empty(session: Session, hash_password_fn) -> None:
    seed_demo_users(session, hash_password_fn)
    session.expire_all()
    seed_demo_articles(session)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
