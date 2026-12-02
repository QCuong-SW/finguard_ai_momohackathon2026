"""
Service tổng hợp Hồ sơ Trình báo Sự cố bằng Gemini AI + Playbook RAG cố định.
"""
from typing import Optional

from core.llm_client import llm_client
from features.incident.prompt import INCIDENT_SYSTEM_PROMPT, build_incident_user_prompt
from features.incident.repository import IncidentRepository
from features.incident.schema import (
    IncidentSummarizeRequest,
    IncidentSummarizeResponse,
    TimelineEvent,
)


class IncidentService:
    def __init__(self, repository: Optional[IncidentRepository] = None):
        self.repository = repository or IncidentRepository()

    def summarize(self, req: IncidentSummarizeRequest) -> IncidentSummarizeResponse:
        kb_context = self.repository.retrieve_playbook()

        if llm_client.is_ready:
            user_prompt = build_incident_user_prompt(
                custom_summary=req.custom_summary,
                total_loss=req.total_loss,
                scam_evidence=req.scam_evidence,
                flagged_transactions=req.flagged_transactions,
                kb_context=kb_context,
            )
            llm_result = llm_client.generate_structured(
                system_prompt=INCIDENT_SYSTEM_PROMPT,
                user_prompt=user_prompt,
                response_schema=IncidentSummarizeResponse,
            )
            if llm_result is not None and llm_result.executive_summary:
                return llm_result

        # Clean fallback
        scam_desc = (
            req.scam_evidence.get("summary")
            if isinstance(req.scam_evidence, dict) and req.scam_evidence.get("summary")
            else "Đối tượng sử dụng tin nhắn / đường link giả mạo cơ quan chức năng hoặc ngân hàng."
        )
        summary = (
            req.custom_summary.strip()
            if req.custom_summary and req.custom_summary.strip()
            else f"Trình báo vụ việc nghi vấn lừa đảo tài chính trực tuyến. {scam_desc} Tổng thiệt hại ghi nhận ước tính {req.total_loss:,.0f} VNĐ."
        )

        timeline = [
            TimelineEvent(time="Bước 1", event=scam_desc),
        ]
        for idx, tx in enumerate(req.flagged_transactions[:3], start=2):
            amt = tx.get("amount", 0)
            recipient = tx.get("recipient", "Tài khoản lạ")
            timeline.append(
                TimelineEvent(
                    time=f"Bước {idx}",
                    event=f"Phát sinh giao dịch nghi vấn {amt:,.0f}đ tới {recipient}.",
                )
            )
        if len(timeline) == 1:
            timeline.append(
                TimelineEvent(
                    time="Bước 2",
                    event=f"Ghi nhận biến động tài chính bất thường với tổng giá trị {req.total_loss:,.0f}đ.",
                )
            )

        return IncidentSummarizeResponse(
            executive_summary=summary,
            timeline=timeline,
            recommended_next_steps=[
                "Gọi ngay tổng đài ngân hàng/ví điện tử để yêu cầu khóa thẻ và lập tra soát giao dịch.",
                "In bản trình báo này kèm sao kê chuyển khoản nộp tại Công an phường/xã hoặc phòng PA05.",
            ],
        )
