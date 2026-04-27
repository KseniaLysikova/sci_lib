import time

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from backend.services.metrics_collector import metrics_collector


def _safe_int_header(request: Request, name: str) -> int:
    try:
        raw = request.headers.get(name)
        if raw is None:
            return 0
        return max(0, int(raw))
    except (TypeError, ValueError):
        return 0


class MetricsMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        if request.url.path.startswith("/api/metrics"):
            return await call_next(request)
        start = time.perf_counter()
        bytes_in = _safe_int_header(request, "content-length")
        response = await call_next(request)
        duration_ms = (time.perf_counter() - start) * 1000.0
        bytes_out = 0
        try:
            cl = response.headers.get("content-length")
            if cl is not None:
                bytes_out = max(0, int(cl))
        except (TypeError, ValueError):
            bytes_out = 0
        metrics_collector.record(duration_ms, bytes_in, bytes_out)
        return response
