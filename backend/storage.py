"""Локальное хранение PDF в каталоге UPLOAD_DIR."""
import os
from typing import BinaryIO

UPLOAD_DIR = os.getenv("UPLOAD_DIR", "uploads")


def ensure_dir() -> None:
    os.makedirs(UPLOAD_DIR, exist_ok=True)


def rel_to_abs(relative: str) -> str:
    if not relative:
        return ""
    return os.path.normpath(os.path.join(UPLOAD_DIR, relative.lstrip("/\\")))


def save_bytes(data: bytes, relative_name: str) -> str:
    """Сохраняет файл в UPLOAD_DIR, возвращает относительное имя для БД."""
    ensure_dir()
    name = relative_name.replace("\\", "/").split("/")[-1]
    path = rel_to_abs(name)
    with open(path, "wb") as f:
        f.write(data)
    return name


def save_fileobj(fileobj: BinaryIO, relative_name: str) -> str:
    ensure_dir()
    name = relative_name.replace("\\", "/").split("/")[-1]
    path = rel_to_abs(name)
    with open(path, "wb") as f:
        f.write(fileobj.read())
    return name


def read_bytes(relative_name: str) -> bytes:
    path = rel_to_abs(relative_name)
    if not os.path.isfile(path):
        raise FileNotFoundError(path)
    with open(path, "rb") as f:
        return f.read()


def delete_file(relative_name: str) -> None:
    if not relative_name:
        return
    path = rel_to_abs(relative_name)
    if os.path.isfile(path):
        try:
            os.unlink(path)
        except OSError:
            pass


def is_configured() -> bool:
    return True
