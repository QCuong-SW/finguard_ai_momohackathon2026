"""
Privacy-Safe AI Observability & Telemetry cho FinGuard AI:
- Ghi nhận structured trace cho mỗi lượt gọi AI: feature, model, prompt_version,
  retrieved_chunk_ids, latency_ms, token_usage, fallback_used, json_valid, guardrails_triggered.
- TUYỆT ĐỐI KHÔNG lưu nội dung tin nhắn thô, file người dùng hay PII (CCCD/SĐT/STK/API Key).
- Sẵn sàng gửi trace sang Langfuse khi cấu hình LANGFUSE_PUBLIC_KEY + LANGFUSE_SECRET_KEY;
  nếu chưa cấu hình thì chạy mượt 100% ở chế độ JSON log + rolling in-memory metrics.
"""
import json
import logging
import os
import time
from collections import deque
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from typing import Any, Deque, Dict, List, Optional

from core.guardrails import scrub_pii_for_logs

logger = logging.getLogger("FinGuardTelemetry")


@dataclass
class AITraceEvent:
    timestamp: str
    feature: str
    model: str
    prompt_version: str
    latency_ms: float
    retrieved_chunk_ids: List[str] = field(default_factory=list)
    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0
    json_valid: bool = True
    fallback_used: bool = False
    guardrails_triggered: List[str] = field(default_factory=list)
    status: str = "ok"
    error_type: Optional[str] = None


class AITelemetryTracker:
    def __init__(self, max_recent: int = 200):
        self._recent: Deque[AITraceEvent] = deque(maxlen=max_recent)
        self._totals: Dict[str, Any] = {
            "total_calls": 0,
            "fallback_calls": 0,
            "failed_calls": 0,
            "guardrail_triggers": 0,
            "total_tokens": 0,
            "by_feature": {},
        }
        self._langfuse = self._init_optional_langfuse()

    def _init_optional_langfuse(self):
        pub = os.getenv("LANGFUSE_PUBLIC_KEY", "").strip()
        sec = os.getenv("LANGFUSE_SECRET_KEY", "").strip()
        if not (pub and sec):
            return None
        try:
            from langfuse import Langfuse  # type: ignore

            client = Langfuse(
                public_key=pub,
                secret_key=sec,
                host=os.getenv("LANGFUSE_HOST", "https://cloud.langfuse.com"),
            )
            logger.info("Đã kích hoạt kết nối Langfuse Observability.")
            return client
        except Exception as exc:
            logger.warning("Không thể khởi tạo Langfuse (%s) — dùng JSON Telemetry cục bộ.", exc)
            return None

    def record(
        self,
        *,
        feature: str,
        model: str,
        prompt_version: str = "v2.0",
        latency_ms: float = 0.0,
        retrieved_chunk_ids: Optional[List[str]] = None,
        prompt_tokens: int = 0,
        completion_tokens: int = 0,
        json_valid: bool = True,
        fallback_used: bool = False,
        guardrails_triggered: Optional[List[str]] = None,
        status: str = "ok",
        error_type: Optional[str] = None,
    ) -> AITraceEvent:
        total_tokens = max(0, int(prompt_tokens) + int(completion_tokens))
        safe_err = scrub_pii_for_logs(error_type) if error_type else None
        event = AITraceEvent(
            timestamp=datetime.now(timezone.utc).isoformat(),
            feature=feature,
            model=model,
            prompt_version=prompt_version,
            latency_ms=round(float(latency_ms), 2),
            retrieved_chunk_ids=list(retrieved_chunk_ids or []),
            prompt_tokens=int(prompt_tokens),
            completion_tokens=int(completion_tokens),
            total_tokens=total_tokens,
            json_valid=bool(json_valid),
            fallback_used=bool(fallback_used),
            guardrails_triggered=list(guardrails_triggered or []),
            status=status,
            error_type=safe_err,
        )

        self._recent.appendleft(event)
        self._totals["total_calls"] += 1
        if fallback_used:
            self._totals["fallback_calls"] += 1
        if status != "ok":
            self._totals["failed_calls"] += 1
        if event.guardrails_triggered:
            self._totals["guardrail_triggers"] += 1
        self._totals["total_tokens"] += total_tokens

        by_feat = self._totals["by_feature"]
        f_stat = by_feat.setdefault(feature, {"calls": 0, "fallbacks": 0, "avg_latency_ms": 0.0})
        prev_calls = f_stat["calls"]
        f_stat["calls"] = prev_calls + 1
        if fallback_used:
            f_stat["fallbacks"] += 1
        f_stat["avg_latency_ms"] = round(
            ((f_stat["avg_latency_ms"] * prev_calls) + event.latency_ms) / f_stat["calls"], 2
        )

        if os.getenv("AI_TELEMETRY_LOG_JSON", "false").lower() == "true":
            logger.info("AI_TRACE %s", json.dumps(asdict(event), ensure_ascii=False))

        if self._langfuse is not None:
            try:
                self._langfuse.trace(
                    name=f"finguard::{feature}",
                    metadata={
                        "model": event.model,
                        "prompt_version": event.prompt_version,
                        "retrieved_chunk_ids": event.retrieved_chunk_ids,
                        "latency_ms": event.latency_ms,
                        "fallback_used": event.fallback_used,
                        "json_valid": event.json_valid,
                        "guardrails_triggered": event.guardrails_triggered,
                        "status": event.status,
                    },
                )
            except Exception:
                pass

        return event

    def summary(self) -> Dict[str, Any]:
        recent_list = list(self._recent)
        latencies = sorted(e.latency_ms for e in recent_list if e.latency_ms > 0)
        p95 = latencies[int(len(latencies) * 0.95)] if latencies else 0.0
        return {
            "langfuse_enabled": self._langfuse is not None,
            "totals": self._totals,
            "p95_latency_ms": round(p95, 2),
            "recent_traces": [asdict(e) for e in recent_list[:20]],
        }


telemetry = AITelemetryTracker()
