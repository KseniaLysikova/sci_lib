from redis.exceptions import RedisError

from backend.config import ML_QUEUE_NAME
from backend.services.redis_client import get_redis


def enqueue_ml_extraction(upload_id: str):
    return get_redis().rpush(ML_QUEUE_NAME, upload_id)


def queue_available() -> bool:
    try:
        get_redis().ping()
        return True
    except RedisError:
        return False
