import os

SECRET_KEY = "super-secret-demo-key-for-lab"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60

QWEN_HF_MODEL = os.getenv("QWEN_HF_MODEL", "Qwen/Qwen2.5-0.5B-Instruct")
QWEN_HF_MODEL_PATH = os.getenv("QWEN_HF_MODEL_PATH", "").strip()
QWEN_MAX_NEW_TOKENS = int(os.getenv("QWEN_MAX_NEW_TOKENS", "1024"))
PDF_TEXT_MAX_CHARS = int(os.getenv("PDF_TEXT_MAX_CHARS", "8000"))

REDIS_URL = os.getenv("REDIS_URL", "redis://127.0.0.1:6379/0")
ML_QUEUE_NAME = os.getenv("ML_QUEUE_NAME", "ml_tasks")
CACHE_TTL_SECONDS = int(os.getenv("CACHE_TTL_SECONDS", "120"))
ML_INFERENCE_TIMEOUT_SECONDS = int(
    os.getenv("ML_INFERENCE_TIMEOUT_SECONDS", "600")
)

METRICS_WINDOW_SECONDS = int(os.getenv("METRICS_WINDOW_SECONDS", "60"))
METRICS_LATENCY_SLA_MS = float(os.getenv("METRICS_LATENCY_SLA_MS", "500"))
METRICS_LATENCY_SAMPLES_MAX = int(
    os.getenv("METRICS_LATENCY_SAMPLES_MAX", "5000")
)

# Инференс Qwen: сэмплы в Redis (воркер → API метрик)
QWEN_METRICS_SAMPLES_MAX = int(os.getenv("QWEN_METRICS_SAMPLES_MAX", "2000"))
QWEN_METRICS_SLA_MS = float(os.getenv("QWEN_METRICS_SLA_MS", "60000"))

# Fluent Bit forward (логи). Пустой host — handler не подключается.
FLUENT_BIT_HOST = os.getenv("FLUENT_BIT_HOST", "").strip()
FLUENT_BIT_PORT = int(os.getenv("FLUENT_BIT_PORT", "24224"))
FLUENT_BIT_TAG = os.getenv("FLUENT_BIT_TAG", "sci.library")
