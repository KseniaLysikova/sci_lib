from fastapi import APIRouter, Depends

from backend.auth import require_roles
from backend.services.metrics_collector import metrics_collector

router = APIRouter()


@router.get(
    "/summary",
    summary="Сводка HTTP-метрик (admin)",
    description=(
        "**Только роль admin** (демо: `admin@example.com` / `123`).\n\n"
        "1. Выполните **POST /api/auth/login** с телом JSON:\n"
        '`{"email":"admin@example.com","password":"123"}`\n'
        "2. Скопируйте **access_token** из ответа.\n"
        "3. Нажмите **Authorize** (замок), в **HTTP Bearer** вставьте токен "
        "(только строку JWT, без префикса `Bearer`).\n"
        "4. Вызовите этот метод."
    ),
)
async def get_metrics_summary(
    current_user: dict = Depends(require_roles("admin")),
):
    """RPS, трафик (байт/с), HTTP latency, Qwen inference latency (Redis), SLA."""
    return metrics_collector.snapshot()
