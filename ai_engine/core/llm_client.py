"""
Gemini LLM Client chuẩn hóa với Structured JSON Output (Pydantic Schema)
và cơ chế tự động báo trạng thái khi chưa cấu hình GEMINI_API_KEY trong .env.
"""
import json
import logging
from typing import Optional, Type, TypeVar

from pydantic import BaseModel

from core.config import settings

logger = logging.getLogger("GeminiLLMClient")

T = TypeVar("T", bound=BaseModel)


class GeminiLLMClient:
    """
    Wrapper gọi Google Gemini API qua SDK chính thức `google-genai`.
    - Nếu GEMINI_API_KEY chưa được cấu hình: client ở chế độ offline (is_ready=False),
      để các feature service chủ động chạy fallback từ RAG context mà không crash app.
    """

    def __init__(
        self,
        api_key: Optional[str] = None,
        model: Optional[str] = None,
        temperature: Optional[float] = None,
    ):
        self.api_key = (api_key if api_key is not None else settings.gemini_api_key).strip()
        self.model = model or settings.gemini_model
        self.temperature = temperature if temperature is not None else settings.gemini_temperature
        self._client = None

        if self.is_ready:
            try:
                from google import genai  # type: ignore
                from google.genai import types  # type: ignore

                self._client = genai.Client(
                    api_key=self.api_key,
                    http_options=types.HttpOptions(timeout=25000),
                )
                logger.info("Khởi tạo GeminiLLMClient thành công (model=%s)", self.model)
            except ImportError:
                logger.warning(
                    "Chưa cài thư viện `google-genai`. Chạy `pip install -r requirements.txt`."
                )
            except Exception as exc:
                logger.error("Lỗi khởi tạo Gemini client: %s", exc)
        else:
            logger.warning(
                "GEMINI_API_KEY chưa được thiết lập trong .env — hệ thống sẽ chạy ở chế độ RAG fallback."
            )

    @property
    def is_ready(self) -> bool:
        return self.api_key.lower() not in {"", "your_gemini_api_key_here", "change_me", "none", "null"}

    _FALLBACK_MODELS = (
        "gemini-3.5-flash-lite",
        "gemini-3.1-flash-lite",
        "gemini-flash-latest",
        "gemini-3.5-flash",
    )

    def generate_structured(
        self,
        system_prompt: str,
        user_prompt: str,
        response_schema: Type[T],
    ) -> Optional[T]:
        """
        Gọi Gemini API và ép đầu ra JSON khớp 100% với Pydantic `response_schema`.
        Tự động chuyển sang model dự phòng mới nhất nếu model trong env bị 404 (deprecated).
        """
        if not self._client:
            return None

        from google.genai import types  # type: ignore

        candidates = [self.model] + [m for m in self._FALLBACK_MODELS if m != self.model]
        is_permanent_upgrade = False

        for candidate_model in candidates:
            try:
                response = self._client.models.generate_content(
                    model=candidate_model,
                    contents=user_prompt,
                    config=types.GenerateContentConfig(
                        system_instruction=system_prompt,
                        temperature=self.temperature,
                        response_mime_type="application/json",
                        response_schema=response_schema,
                    ),
                )

                raw_text = (response.text or "").strip()
                if not raw_text:
                    logger.warning("Gemini (%s) trả về nội dung rỗng.", candidate_model)
                    continue

                data = json.loads(raw_text)
                validated = response_schema.model_validate(data)
                if is_permanent_upgrade and candidate_model != self.model:
                    logger.info(
                        "Tự động chuyển Gemini model từ `%s` sang `%s`.",
                        self.model,
                        candidate_model,
                    )
                    self.model = candidate_model
                return validated
            except Exception as exc:
                err_str = str(exc)
                if "404" in err_str or "NOT_FOUND" in err_str:
                    logger.warning(
                        "Model `%s` không khả dụng (404), chuyển sang model kế tiếp...",
                        candidate_model,
                    )
                    is_permanent_upgrade = True
                    continue
                if any(
                    tok in err_str
                    for tok in ("503", "UNAVAILABLE", "429", "504", "DEADLINE_EXCEEDED", "timed out", "Timeout")
                ):
                    logger.warning(
                        "Model `%s` đang quá tải/timeout tạm thời, thử model dự phòng...",
                        candidate_model,
                    )
                    continue
                logger.error("Gemini structured generation failed (%s): %s", candidate_model, exc)
                return None

        return None

    def generate_structured_multimodal(
        self,
        system_prompt: str,
        user_prompt: str,
        file_bytes: bytes,
        mime_type: str,
        response_schema: Type[T],
    ) -> Optional[T]:
        """
        Gọi Gemini Multimodal (Vision / PDF native) với tệp nhị phân (PNG/JPG/WebP/PDF)
        và ép đầu ra JSON chuẩn Pydantic `response_schema`.
        """
        if not self._client or not file_bytes:
            return None

        from google.genai import types  # type: ignore

        candidates = [self.model] + [m for m in self._FALLBACK_MODELS if m != self.model]
        is_permanent_upgrade = False
        file_part = types.Part.from_bytes(data=file_bytes, mime_type=mime_type)

        for candidate_model in candidates:
            try:
                response = self._client.models.generate_content(
                    model=candidate_model,
                    contents=[file_part, user_prompt],
                    config=types.GenerateContentConfig(
                        system_instruction=system_prompt,
                        temperature=self.temperature,
                        response_mime_type="application/json",
                        response_schema=response_schema,
                    ),
                )

                raw_text = (response.text or "").strip()
                if not raw_text:
                    logger.warning("Gemini multimodal (%s) trả về rỗng.", candidate_model)
                    continue

                data = json.loads(raw_text)
                validated = response_schema.model_validate(data)
                if is_permanent_upgrade and candidate_model != self.model:
                    self.model = candidate_model
                return validated
            except Exception as exc:
                err_str = str(exc)
                if "404" in err_str or "NOT_FOUND" in err_str:
                    is_permanent_upgrade = True
                    continue
                if any(
                    tok in err_str
                    for tok in ("503", "UNAVAILABLE", "429", "504", "DEADLINE_EXCEEDED", "timed out", "Timeout")
                ):
                    logger.warning(
                        "Gemini multimodal (%s) tạm quá tải/timeout, thử model kế tiếp...",
                        candidate_model,
                    )
                    continue
                logger.error(
                    "Gemini multimodal structured generation failed (%s): %s",
                    candidate_model,
                    exc,
                )
                return None

        return None


# Singleton dùng chung cho toàn bộ feature services
llm_client = GeminiLLMClient()
