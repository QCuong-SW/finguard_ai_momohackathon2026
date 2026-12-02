"""
Schema (Pydantic) cho Feature Incident Summarizer (tổng hợp đơn trình báo sự cố bằng AI).
"""
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class IncidentSummarizeRequest(BaseModel):
    custom_summary: Optional[str] = Field(None, description="Ghi chú thêm của người dùng")
    total_loss: float = Field(default=0, ge=0)
    scam_evidence: Optional[Dict[str, Any]] = Field(None, description="Kết quả quét tin nhắn/URL lừa đảo liên quan")
    flagged_transactions: List[Dict[str, Any]] = Field(default_factory=list, description="Danh sách giao dịch bất thường liên quan")


class TimelineEvent(BaseModel):
    time: str
    event: str


class IncidentSummarizeResponse(BaseModel):
    executive_summary: str = Field(..., description="Đoạn tóm tắt mạch lạc, trang trọng phục vụ trình báo ngân hàng/công an")
    timeline: List[TimelineEvent] = Field(default_factory=list)
    recommended_next_steps: List[str] = Field(default_factory=list)
