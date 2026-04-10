import os
import sys
import time

from redis import Redis

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(CURRENT_DIR)
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.config import ML_QUEUE_NAME, REDIS_URL  # noqa: E402
from backend.worker_tasks import process_upload  # noqa: E402


def main():
    redis = Redis.from_url(REDIS_URL)
    print(f"Worker started. Queue: {ML_QUEUE_NAME}")
    while True:
        try:
            item = redis.blpop(ML_QUEUE_NAME, timeout=5)
            if not item:
                continue
            _, raw_upload_id = item
            upload_id = raw_upload_id.decode("utf-8")
            process_upload(upload_id)
        except KeyboardInterrupt:
            print("Worker stopped.")
            break
        except Exception as exc:
            print(f"Worker error: {exc}")
            time.sleep(1)


if __name__ == "__main__":
    main()
