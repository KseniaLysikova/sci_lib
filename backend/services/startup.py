from backend.auth import hash_password
from backend.db import SessionLocal, init_db, seed_if_empty


def startup_event() -> None:
    init_db()
    db = SessionLocal()
    try:
        seed_if_empty(db, hash_password)
    finally:
        db.close()
