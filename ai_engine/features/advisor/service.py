"""
Service nghiệp vụ cho Feature Persona Decision Advisor.
Kết hợp dữ liệu User Persona + Hành động dự kiến + Quy tắc tài chính cố định từ `finance_rules_kb`.
Tích hợp Deterministic Abstain Policy (khi thiếu thu nhập/số tiền), Citation Validator & Telemetry.
"""
import time
from typing import Optional

from core.guardrails import check_advisor_abstain_reason, validate_and_filter_citations
from core.llm_client import llm_client
from features.advisor.prompt import ADVISOR_SYSTEM_PROMPT, build_advisor_user_prompt
from features.advisor.repository import AdvisorRepository
from features.advisor.schema import (
    ActionOption,
    AdvisorRequest,
    AdvisorResponse,
    PersonalizedAnalysis,
)
from observability.telemetry import telemetry


class AdvisorService:
    def __init__(self, repository: Optional[AdvisorRepository] = None):
        self.repository = repository or AdvisorRepository()

    def recommend(self, req: AdvisorRequest) -> AdvisorResponse:
        t0 = time.perf_counter()
        action = req.action
        persona = req.persona

        amount = float(action.get("amount", 0) or 0)
        income = float(persona.get("monthly_income", 0) or 0)

        query = (
            f"tài chính cá nhân 50/30/20 DTI quỹ dự phòng "
            f"{action.get('proposed_action', '')} {action.get('category', '')} "
            f"{action.get('notes', '')} {action.get('description', '')} {persona.get('risk_appetite', '')}"
        )
        kb_context, chunks = self.repository.retrieve_finance_guidelines(query, top_k=4)
        chunk_codes = [c.code for c in chunks]
        rag_refs = [f"{c.code}: {c.title}" for c in chunks]

        # Deterministic Abstain Policy khi thiếu dữ liệu nền tảng
        abstain_reason = check_advisor_abstain_reason(amount=amount, monthly_income=income)
        if abstain_reason:
            telemetry.record(
                feature="advisor.recommend",
                model="deterministic-abstain",
                latency_ms=(time.perf_counter() - t0) * 1000,
                retrieved_chunk_ids=chunk_codes,
                guardrails_triggered=["abstain_missing_data"],
            )
            return AdvisorResponse(
                recommendation="CAUTION_HOLD",
                headline=abstain_reason,
                personalized_analysis=PersonalizedAnalysis(
                    current_budget_status="Chưa đủ dữ liệu thu nhập hoặc giá trị giao dịch để đánh giá ngân sách.",
                    upcoming_obligations="Vui lòng bổ sung thu nhập hàng tháng và các khoản cố định để hệ thống tính tỷ lệ DTI chính xác.",
                    emergency_fund_impact="Chưa thể ước lượng tác động lên quỹ dự phòng khẩn cấp khi thiếu số liệu đầu vào.",
                ),
                action_options=[
                    ActionOption(
                        option="Cập nhật hồ sơ tài chính cá nhân",
                        description="Nhập thu nhập tháng và hạn mức chi tiêu an toàn trong phần Hồ sơ để nhận tư vấn chính xác.",
                    )
                ],
                rag_references=validate_and_filter_citations(rag_refs).valid_references,
            )

        if llm_client.is_ready:
            user_prompt = build_advisor_user_prompt(
                action=action,
                persona=persona,
                kb_context=kb_context,
            )
            llm_result = llm_client.generate_structured(
                system_prompt=ADVISOR_SYSTEM_PROMPT,
                user_prompt=user_prompt,
                response_schema=AdvisorResponse,
            )
            if llm_result is not None:
                validated_cites = validate_and_filter_citations(
                    llm_result.rag_references or rag_refs
                )
                llm_result.rag_references = validated_cites.valid_references or rag_refs
                telemetry.record(
                    feature="advisor.recommend",
                    model=llm_client.model,
                    latency_ms=(time.perf_counter() - t0) * 1000,
                    retrieved_chunk_ids=chunk_codes,
                    guardrails_triggered=(
                        ["citation_filtered"] if validated_cites.invalid_references else []
                    ),
                )
                return llm_result

        res = self._fallback_recommend(action, persona, rag_refs)
        telemetry.record(
            feature="advisor.recommend",
            model="local-fallback",
            latency_ms=(time.perf_counter() - t0) * 1000,
            retrieved_chunk_ids=chunk_codes,
            fallback_used=True,
        )
        return res

    def _fallback_recommend(
        self, action: dict, persona: dict, rag_refs: list[str]
    ) -> AdvisorResponse:
        amount = float(action.get("amount", 0) or 0)
        income = float(persona.get("monthly_income", 15_000_000) or 15_000_000)
        safe_limit = float(persona.get("safe_spending_limit", income * 0.3) or income * 0.3)
        proposed = str(action.get("proposed_action", "SPENDING")).upper()
        ratio = (amount / safe_limit) if safe_limit > 0 else 1.0

        if ratio <= 0.5 and proposed != "BORROWING":
            rec = "PROCEED"
            headline = "Khoản chi nằm trong ngưỡng an toàn, bạn có thể tiến hành."
            budget_msg = f"Khoản chi {amount:,.0f}đ chỉ chiếm khoảng {ratio*100:.0f}% hạn mức chi tiêu an toàn ({safe_limit:,.0f}đ)."
            ef_msg = "Không làm ảnh hưởng tới quỹ dự phòng khẩn cấp 3–6 tháng sinh hoạt."
            options = [
                ActionOption(
                    option="Thanh toán trực tiếp",
                    description="Giữ lại phần dư để bổ sung vào mục tiêu tiết kiệm 20% hàng tháng.",
                )
            ]
        elif ratio <= 1.2 and proposed != "BORROWING":
            rec = "CAUTION_HOLD"
            headline = "Cân nhắc hoãn khoản chi này sang chu kỳ lương sau để tránh hụt ngân sách thiết yếu!"
            budget_msg = f"Khoản chi {amount:,.0f}đ chiếm tới {ratio*100:.0f}% hạn mức an toàn ({safe_limit:,.0f}đ) của tháng."
            ef_msg = "Nếu chi ngay, quỹ dự phòng khẩn cấp có nguy cơ giảm xuống dưới ngưỡng an toàn 3 tháng."
            options = [
                ActionOption(
                    option="Trì hoãn sau ngày nhận lương",
                    description="Chờ sang chu kỳ thu nhập mới để không ảnh hưởng tiền thuê nhà và hóa đơn cuối tháng.",
                ),
                ActionOption(
                    option="Chia nhỏ trả góp 0% (không phí chuyển đổi)",
                    description="Giữ tổng nghĩa vụ trả góp hàng tháng dưới ngưỡng an toàn DTI 35% thu nhập.",
                ),
            ]
        else:
            rec = "STRONGLY_DISCOURAGED"
            headline = "Khuyến cáo KHÔNG NÊN thực hiện khoản cam kết này ngay lúc này — vượt ngưỡng an toàn tài chính!"
            budget_msg = f"Khoản tiền {amount:,.0f}đ vượt ngưỡng an toàn ({safe_limit:,.0f}đ) theo hồ sơ cá nhân."
            ef_msg = "Có nguy cơ rút cạn quỹ dự phòng khẩn cấp và gây mất cân đối dòng tiền cuối tháng."
            options = [
                ActionOption(
                    option="Tạm dừng & tích lũy theo mục tiêu",
                    description="Trích 15–20% thu nhập mỗi tháng vào quỹ riêng cho đến khi đủ tiền mặt.",
                ),
                ActionOption(
                    option="Chọn phương án có chi phí thấp hơn",
                    description="Cân nhắc sản phẩm/dịch vụ phù hợp với ngân sách thực tế hiện tại.",
                ),
            ]

        return AdvisorResponse(
            recommendation=rec,
            headline=headline,
            personalized_analysis=PersonalizedAnalysis(
                current_budget_status=budget_msg,
                upcoming_obligations="Ưu tiên thanh toán các khoản cố định cuối tháng (tiền nhà, điện nước, hóa đơn định kỳ) trước khi chi mua sắm.",
                emergency_fund_impact=ef_msg,
            ),
            action_options=options,
            rag_references=validate_and_filter_citations(rag_refs).valid_references,
        )
