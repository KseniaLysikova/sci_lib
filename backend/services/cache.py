import hashlib
import json
from typing import Any, Optional

from redis.exceptions import RedisError

from backend.config import CACHE_TTL_SECONDS
from backend.services.redis_client import get_redis


def _key(namespace: str, payload: Optional[dict] = None) -> str:
    if not payload:
        return f"cache:{namespace}"
    raw = json.dumps(payload, sort_keys=True, ensure_ascii=False)
    digest = hashlib.sha256(raw.encode("utf-8")).hexdigest()
    return f"cache:{namespace}:{digest}"


def get_json(namespace: str, payload: Optional[dict] = None) -> Optional[Any]:
    try:
        data = get_redis().get(_key(namespace, payload))
    except RedisError:
        return None
    if not data:
        return None
    try:
        return json.loads(data)
    except json.JSONDecodeError:
        return None


def set_json(
    namespace: str,
    value: Any,
    payload: Optional[dict] = None,
) -> None:
    try:
        get_redis().setex(
            _key(namespace, payload),
            CACHE_TTL_SECONDS,
            json.dumps(value, ensure_ascii=False),
        )
    except RedisError:
        return


def invalidate_prefix(prefix: str) -> None:
    try:
        redis = get_redis()
        for key in redis.scan_iter(match=f"cache:{prefix}*"):
            redis.delete(key)
    except RedisError:
        return
