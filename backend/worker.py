import logging
import os
import sys
import time

from redis import Redis

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(CURRENT_DIR)
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.config import ML_QUEUE_NAME, REDIS_URL  # noqa: E402
from backend.fluent_logging import setup_fluent_logging  # noqa: E402
from backend.worker_tasks import process_upload  # noqa: E402

_LOG = logging.getLogger(__name__)


def main():
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )
    setup_fluent_logging("worker")

    redis = Redis.from_url(REDIS_URL)
    _LOG.info("Worker started. Queue: %s", ML_QUEUE_NAME)
    while True:
        try:
            item = redis.blpop(ML_QUEUE_NAME, timeout=5)
            if not item:
                continue
            _, raw_upload_id = item
            upload_id = raw_upload_id.decode("utf-8")
            process_upload(upload_id)
        except KeyboardInterrupt:
            _LOG.info("Worker stopped.")
            break
        except Exception as exc:
            _LOG.exception("Worker error: %s", exc)
            time.sleep(1)


if __name__ == "__main__":
    main()
