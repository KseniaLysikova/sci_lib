"""Отправка логов в Fluent Bit (forward), если задан FLUENT_BIT_HOST."""

from __future__ import annotations

import logging
from typing import Iterable

from backend.config import FLUENT_BIT_HOST, FLUENT_BIT_PORT, FLUENT_BIT_TAG

_LOGGERS_TO_ATTACH: Iterable[str] = (
    "",  # root
    "uvicorn",
    "uvicorn.error",
    "uvicorn.access",
)


def setup_fluent_logging(service: str = "backend") -> None:
    if not FLUENT_BIT_HOST:
        return

    port = FLUENT_BIT_PORT
    tag = FLUENT_BIT_TAG

    try:
        from fluent import handler as fh
    except ImportError:
        logging.getLogger(__name__).warning(
            "fluent-logger not installed; skipping Fluent Bit handler"
        )
        return

    fmt = {
        "level": "%(levelname)s",
        "service": service,
        "logger": "%(name)s",
        "message": "%(message)s",
    }
    formatter = fh.FluentRecordFormatter(fmt)

    try:
        fluent_handler = fh.FluentHandler(
            tag,
            host=FLUENT_BIT_HOST,
            port=port,
        )
    except Exception as exc:  # noqa: BLE001 — не валим старт при сетевой ошибке
        logging.getLogger(__name__).warning(
            "Fluent Bit handler not created: %s", exc
        )
        return

    fluent_handler.setFormatter(formatter)
    fluent_handler.setLevel(logging.INFO)

    for name in _LOGGERS_TO_ATTACH:
        logging.getLogger(name).addHandler(fluent_handler)
