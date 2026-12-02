"""
Prompt cho Feature Incident Dossier Summarizer (trình báo ngân hàng / công an).
"""
import json
from typing import Any, Dict, List, Optional

INCIDENT_SYSTEM_PROMPT = """
Bạn là FinGuard AI Incident Assistant — Chuyên gia soạn thảo đơn trình báo sự cố lừa đảo tài chính tại Việt Nam.

NHIỆM VỤ:
- Dựa vào dữ liệu bằng chứng quét lừa đảo, danh sách giao dịch bất thường và ghi chú của người dùng, soạn thảo:
  1. `executive_summary`: 1 đoạn văn tiếng Việt rõ ràng, khách quan, chuẩn văn phong trình báo gửi Ngân hàng hoặc Cơ quan Công an (PA05 / Công an phường xã), nêu rõ thủ đoạn, diễn biến và tổng thiệt hại.
  2. `timeline`: 3–5 mốc thời gian tuần tự mạch lạc dựa trên dữ liệu đầu vào.
  3. `recommended_next_steps`: 2–3 bước hành động khẩn cấp theo quy trình giờ vàng từ <PLAYBOOK_KB>.
- TUYỆT ĐỐI không bịa đặt số tài khoản hay tên người nhận không có trong dữ liệu đầu vào.

Trả về duy nhất JSON hợp lệ theo schema yêu cầu.
""".strip()


def build_incident_user_prompt(
    custom_summary: Optional[str],
    total_loss: float,
    scam_evidence: Optional[Dict[str, Any]],
    flagged_transactions: List[Dict[str, Any]],
    kb_context: str,
) -> str:
    payload = {
        "custom_summary": custom_summary or "",
        "total_loss_vnd": total_loss,
        "scam_evidence": scam_evidence,
        "flagged_transactions": flagged_transactions,
    }
    return (
        f"<PLAYBOOK_KB>\n{kb_context}\n</PLAYBOOK_KB>\n\n"
        f"<INCIDENT_DATA>\n{json.dumps(payload, ensure_ascii=False, indent=2)}\n</INCIDENT_DATA>"
    )
