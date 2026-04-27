"""In-process HTTP metrics: RPS, traffic (bytes), latency vs SLA."""
import threading
import time
from collections import deque
from typing import Any, Deque, Dict, List, Optional, Tuple

from backend.config import (
    METRICS_LATENCY_SAMPLES_MAX,
    METRICS_LATENCY_SLA_MS,
    METRICS_WINDOW_SECONDS,
)
from backend.services.qwen_inference_metrics import build_snapshot_block


def _percentile_nearest(sorted_vals: List[float], p: float) -> Optional[float]:
    if not sorted_vals:
        return None
    n = len(sorted_vals)
    if n == 1:
        return sorted_vals[0]
    idx = min(int(round(p * (n - 1))), n - 1)
    return sorted_vals[idx]


class MetricsCollector:
    """Thread-safe; one instance per process (uvicorn worker)."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        # second_epoch -> {requests, bytes_in, bytes_out, lat_sum_ms, lat_max_ms, lat_count}
        self._buckets: Dict[int, Dict[str, float]] = {}
        self._lat_samples: Deque[Tuple[int, float]] = deque(maxlen=METRICS_LATENCY_SAMPLES_MAX)

    def record(
        self,
        duration_ms: float,
        bytes_in: int,
        bytes_out: int,
    ) -> None:
        sec = int(time.time())
        with self._lock:
            self._prune_locked(sec)
            b = self._buckets.setdefault(
                sec,
                {
                    "requests": 0,
                    "bytes_in": 0,
                    "bytes_out": 0,
                    "lat_sum_ms": 0.0,
                    "lat_max_ms": 0.0,
                    "lat_count": 0,
                },
            )
            b["requests"] += 1
            b["bytes_in"] += bytes_in
            b["bytes_out"] += bytes_out
            b["lat_sum_ms"] += duration_ms
            b["lat_max_ms"] = max(b["lat_max_ms"], duration_ms)
            b["lat_count"] += 1
            self._lat_samples.append((sec, duration_ms))

    def _prune_locked(self, current_sec: int) -> None:
        cutoff = current_sec - METRICS_WINDOW_SECONDS - 2
        for k in list(self._buckets.keys()):
            if k < cutoff:
                del self._buckets[k]
        while self._lat_samples and self._lat_samples[0][0] < cutoff:
            self._lat_samples.popleft()

    def snapshot(self) -> Dict[str, Any]:
        now = int(time.time())
        start = now - METRICS_WINDOW_SECONDS + 1
        with self._lock:
            self._prune_locked(now)
            per_sec = list(range(start, now + 1))
            per_sec_rps = [
                int(self._buckets.get(s, {}).get("requests", 0) or 0)
                for s in per_sec
            ]
            per_sec_bin = [
                int(self._buckets.get(s, {}).get("bytes_in", 0) or 0)
                for s in per_sec
            ]
            per_sec_bout = [
                int(self._buckets.get(s, {}).get("bytes_out", 0) or 0)
                for s in per_sec
            ]
            lat_in_window = [ms for ts, ms in self._lat_samples if ts >= start]

        qwen_block = build_snapshot_block()

        total_req = sum(per_sec_rps)
        if total_req == 0 and not lat_in_window:
            empty = self._empty_snapshot()
            empty["qwen_inference_latency_ms"] = qwen_block
            return empty

        total_bin = sum(per_sec_bin)
        total_bout = sum(per_sec_bout)
        window = max(METRICS_WINDOW_SECONDS, 1)

        rps_current = float(per_sec_rps[-1]) if per_sec_rps else 0.0

        rps_avg = total_req / window
        rps_peak = float(max(per_sec_rps)) if per_sec_rps else 0.0

        bin_avg = total_bin / window
        bin_peak = float(max(per_sec_bin)) if per_sec_bin else 0.0
        bout_avg = total_bout / window
        bout_peak = float(max(per_sec_bout)) if per_sec_bout else 0.0

        lat_sorted = sorted(lat_in_window)
        n_lat = len(lat_sorted)
        lat_avg = sum(lat_sorted) / n_lat if n_lat else None
        over_sla = sum(1 for x in lat_sorted if x > METRICS_LATENCY_SLA_MS)

        return {
            "window_seconds": METRICS_WINDOW_SECONDS,
            "sla_latency_ms": METRICS_LATENCY_SLA_MS,
            "rps": {
                "current_second": rps_current,
                "avg_over_window": round(rps_avg, 4),
                "peak_per_second": rps_peak,
            },
            "traffic_bytes_per_second": {
                "request_avg": round(bin_avg, 2),
                "request_peak": bin_peak,
                "response_avg": round(bout_avg, 2),
                "response_peak": bout_peak,
            },
            "latency_ms": {
                "avg": round(lat_avg, 3) if lat_avg is not None else None,
                "p50": round(_percentile_nearest(lat_sorted, 0.50), 3)
                if lat_sorted
                else None,
                "p95": round(_percentile_nearest(lat_sorted, 0.95), 3)
                if lat_sorted
                else None,
                "p99": round(_percentile_nearest(lat_sorted, 0.99), 3)
                if lat_sorted
                else None,
                "max": round(max(lat_sorted), 3) if lat_sorted else None,
                "samples_in_window": n_lat,
                "requests_over_sla": over_sla,
                "requests_over_sla_pct": round(100.0 * over_sla / n_lat, 2)
                if n_lat
                else None,
            },
            "totals_in_window": {
                "requests": total_req,
                "bytes_in": int(total_bin),
                "bytes_out": int(total_bout),
            },
            "qwen_inference_latency_ms": qwen_block,
        }

    def _empty_snapshot(self) -> Dict[str, Any]:
        return {
            "window_seconds": METRICS_WINDOW_SECONDS,
            "sla_latency_ms": METRICS_LATENCY_SLA_MS,
            "rps": {
                "current_second": 0.0,
                "avg_over_window": 0.0,
                "peak_per_second": 0.0,
            },
            "traffic_bytes_per_second": {
                "request_avg": 0.0,
                "request_peak": 0.0,
                "response_avg": 0.0,
                "response_peak": 0.0,
            },
            "latency_ms": {
                "avg": None,
                "p50": None,
                "p95": None,
                "p99": None,
                "max": None,
                "samples_in_window": 0,
                "requests_over_sla": 0,
                "requests_over_sla_pct": None,
            },
            "totals_in_window": {
                "requests": 0,
                "bytes_in": 0,
                "bytes_out": 0,
            },
        }


metrics_collector = MetricsCollector()
