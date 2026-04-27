"""Длительность инференса Qwen: запись из ml-worker, чтение в API метрик (Redis)."""

from __future__ import annotations

import json
import logging
import time
from typing import Any, Dict, List, Optional

from redis.exceptions import RedisError

from backend.config import (
    METRICS_WINDOW_SECONDS,
    QWEN_METRICS_SAMPLES_MAX,
    QWEN_METRICS_SLA_MS,
)
from backend.services.redis_client import get_redis

_LOG = logging.getLogger(__name__)

_REDIS_KEY = "metrics:qwen_inference_samples"


def _percentile_nearest(sorted_vals: List[float], p: float) -> Optional[float]:
    if not sorted_vals:
        return None
    n = len(sorted_vals)
    if n == 1:
        return sorted_vals[0]
    idx = min(int(round(p * (n - 1))), n - 1)
    return sorted_vals[idx]


def record_qwen_inference_ms(duration_ms: float, success: bool) -> None:
    """Вызывать из воркера после попытки инференса (успех или ошибка)."""
    try:
        r = get_redis()
        payload = json.dumps(
            {
                "t": int(time.time()),
                "ms": round(float(duration_ms), 3),
                "ok": bool(success),
            },
            separators=(",", ":"),
        )
        r.lpush(_REDIS_KEY, payload)
        r.ltrim(_REDIS_KEY, 0, QWEN_METRICS_SAMPLES_MAX - 1)
    except RedisError as exc:
        _LOG.debug("Qwen metrics Redis write skipped: %s", exc)


def build_snapshot_block() -> Dict[str, Any]:
    """Сводка по окну METRICS_WINDOW_SECONDS (как у HTTP latency)."""
    now = int(time.time())
    start = now - METRICS_WINDOW_SECONDS + 1

    try:
        lines = get_redis().lrange(_REDIS_KEY, 0, -1)
    except RedisError as exc:
        _LOG.debug("Qwen metrics Redis read skipped: %s", exc)
        return _empty_qwen_block()

    durations_ms: List[float] = []
    success_n = 0
    fail_n = 0
    for line in lines:
        if not line:
            continue
        try:
            obj = json.loads(line)
            ts = int(obj["t"])
            if ts < start:
                continue
            durations_ms.append(float(obj["ms"]))
            if obj.get("ok", True):
                success_n += 1
            else:
                fail_n += 1
        except (TypeError, ValueError, KeyError, json.JSONDecodeError):
            continue

    n = len(durations_ms)
    if n == 0:
        return _empty_qwen_block()

    sorted_ms = sorted(durations_ms)
    avg = sum(sorted_ms) / n
    over_sla = sum(1 for x in sorted_ms if x > QWEN_METRICS_SLA_MS)

    return {
        "window_seconds": METRICS_WINDOW_SECONDS,
        "sla_ms": QWEN_METRICS_SLA_MS,
        "avg": round(avg, 3),
        "p50": round(_percentile_nearest(sorted_ms, 0.50), 3),
        "p95": round(_percentile_nearest(sorted_ms, 0.95), 3),
        "p99": round(_percentile_nearest(sorted_ms, 0.99), 3),
        "max": round(max(sorted_ms), 3),
        "samples_in_window": n,
        "inferences_over_sla": over_sla,
        "inferences_over_sla_pct": round(100.0 * over_sla / n, 2),
        "successful_in_window": success_n,
        "failed_in_window": fail_n,
    }


def _empty_qwen_block() -> Dict[str, Any]:
    return {
        "window_seconds": METRICS_WINDOW_SECONDS,
        "sla_ms": QWEN_METRICS_SLA_MS,
        "avg": None,
        "p50": None,
        "p95": None,
        "p99": None,
        "max": None,
        "samples_in_window": 0,
        "inferences_over_sla": 0,
        "inferences_over_sla_pct": None,
        "successful_in_window": 0,
        "failed_in_window": 0,
    }
