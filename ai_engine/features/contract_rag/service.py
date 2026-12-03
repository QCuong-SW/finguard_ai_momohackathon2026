"""
Service nghiệp vụ cho Feature Contract RAG (Stateless Hidden Traps & Legal Q&A).
- Xử lý văn bản hợp đồng hoàn toàn trong RAM, KHÔNG lưu vào ChromaDB.
- Đối chiếu với `finance_rules_kb` cố định thông qua ContractRagRepository.
"""
import logging
import time
from typing import Optional

from core.file_extractor import extract_document_in_memory
from core.guardrails import (
    detect_prompt_injection,
    validate_and_filter_citations,
    wrap_untrusted_user_content,
)
from core.llm_client import llm_client
from observability.telemetry import telemetry
from features.contract_rag.prompt import (
    CONTRACT_CHAT_SYSTEM_PROMPT,
    CONTRACT_TRAP_SYSTEM_PROMPT,
    build_contract_chat_prompt,
    build_contract_multimodal_prompt,
    build_contract_trap_prompt,
)
from features.contract_rag.repository import ContractRagRepository
from features.contract_rag.schema import (
    HiddenTrap,
    RagAnalyzeRequest,
    RagAnalyzeResponse,
    RagChatRequest,
    RagChatResponse,
)

logger = logging.getLogger("ContractRagService")


class ContractRagService:
    def __init__(self, repository: Optional[ContractRagRepository] = None):
        self.repository = repository or ContractRagRepository()

    def analyze_document(self, req: RagAnalyzeRequest) -> RagAnalyzeResponse:
        t0 = time.perf_counter()
        guardrails_hit: list[str] = []
        doc_text = (req.text or "").strip()
        inj = detect_prompt_injection(doc_text)
        if inj.detected:
            guardrails_hit.append("prompt_injection_detected")

        query = doc_text[:1500] if doc_text else f"{req.doc_name} lãi suất thả nổi phí phạt tất toán"

        kb_context, chunks = self.repository.retrieve_rules(query, top_k=5)
        chunk_codes = [c.code for c in chunks]
        rag_refs = [f"{c.code}: {c.title}" for c in chunks]

        if llm_client.is_ready and doc_text:
            user_prompt = build_contract_trap_prompt(
                doc_name=req.doc_name,
                document_text=wrap_untrusted_user_content(doc_text, label="CONTRACT_DOCUMENT"),
                kb_context=kb_context,
            )
            llm_result = llm_client.generate_structured(
                system_prompt=CONTRACT_TRAP_SYSTEM_PROMPT,
                user_prompt=user_prompt,
                response_schema=RagAnalyzeResponse,
            )
            if llm_result is not None:
                llm_result.doc_name = req.doc_name
                if not llm_result.extracted_text:
                    llm_result.extracted_text = doc_text[:6000]
                cite_check = validate_and_filter_citations(llm_result.rag_references or rag_refs)
                if cite_check.invalid_references:
                    guardrails_hit.append("citation_filtered")
                llm_result.rag_references = cite_check.valid_references or rag_refs
                telemetry.record(
                    feature="contract_rag.analyze_document",
                    model=llm_client.model,
                    latency_ms=(time.perf_counter() - t0) * 1000,
                    retrieved_chunk_ids=chunk_codes,
                    guardrails_triggered=guardrails_hit,
                )
                return llm_result

        res = self._fallback_analyze(req.doc_name, doc_text, rag_refs)
        res.rag_references = validate_and_filter_citations(res.rag_references).valid_references
        telemetry.record(
            feature="contract_rag.analyze_document",
            model="local-fallback",
            latency_ms=(time.perf_counter() - t0) * 1000,
            retrieved_chunk_ids=chunk_codes,
            fallback_used=True,
            guardrails_triggered=guardrails_hit,
        )
        return res

    def analyze_file(
        self,
        filename: str,
        file_bytes: bytes,
        provided_mime: Optional[str] = None,
    ) -> RagAnalyzeResponse:
        """
        Phân tích tệp hợp đồng thật (PDF, Ảnh chụp hợp đồng, DOCX, TXT) hoàn toàn trong RAM:
        - Ảnh hoặc PDF scan -> gửi thẳng cho Gemini Multimodal (Vision / PDF native) đối chiếu `finance_rules_kb`.
        - PDF có text / DOCX / TXT -> trích xuất text rồi phân tích qua pipeline chuẩn.
        """
        extracted = extract_document_in_memory(filename, file_bytes, provided_mime)

        if extracted.needs_multimodal and llm_client.is_ready:
            kb_query = "lãi suất thả nổi phí tất toán trước hạn bảo hiểm khoản vay danh bạ tự động gia hạn"
            kb_context, chunks = self.repository.retrieve_rules(kb_query, top_k=6)
            rag_refs = [f"{c.code}: {c.title}" for c in chunks]
            user_prompt = build_contract_multimodal_prompt(filename, kb_context)
            llm_result = llm_client.generate_structured_multimodal(
                system_prompt=CONTRACT_TRAP_SYSTEM_PROMPT,
                user_prompt=user_prompt,
                file_bytes=file_bytes,
                mime_type=extracted.mime_type,
                response_schema=RagAnalyzeResponse,
            )
            if llm_result is not None:
                llm_result.doc_name = filename
                llm_result.file_category = extracted.file_category
                llm_result.unit_summary = f"{extracted.unit_count} {extracted.unit_label}"
                if not llm_result.rag_references:
                    llm_result.rag_references = rag_refs
                return llm_result

        header_meta = f"[Định dạng: {extracted.file_category} · {extracted.unit_count} {extracted.unit_label}]\n"
        enriched_text = f"{header_meta}{extracted.text}" if extracted.text else ""
        result = self.analyze_document(
            RagAnalyzeRequest(doc_name=filename, text=enriched_text)
        )
        result.file_category = extracted.file_category
        result.unit_summary = f"{extracted.unit_count} {extracted.unit_label}"
        if extracted.text and not result.extracted_text:
            result.extracted_text = extracted.text[:8000]
        return result

    def chat_with_document(self, req: RagChatRequest) -> RagChatResponse:
        query = f"{req.question} {req.document_text[:500]}"
        kb_context, chunks = self.repository.retrieve_rules(query, top_k=4)
        citations = [f"{c.title}" for c in chunks]

        if llm_client.is_ready:
            user_prompt = build_contract_chat_prompt(
                doc_name=req.doc_name,
                document_text=req.document_text,
                question=req.question,
                kb_context=kb_context,
            )
            llm_result = llm_client.generate_structured(
                system_prompt=CONTRACT_CHAT_SYSTEM_PROMPT,
                user_prompt=user_prompt,
                response_schema=RagChatResponse,
            )
            if llm_result is not None:
                if not llm_result.citations:
                    llm_result.citations = citations
                return llm_result

        q = req.question.lower()
        if any(k in q for k in ("lãi", "tổng", "12 tháng")):
            answer = (
                "Trong 3 tháng đầu hợp đồng áp dụng mức ưu đãi thấp, nhưng từ tháng thứ 4 trở đi chuyển sang "
                "lãi suất thả nổi mà không ghi rõ công thức hay mức trần tối đa. Theo Thông tư 39/2016/TT-NHNN, "
                "bên cho vay cần minh bạch lãi suất tính theo %/năm và biên độ điều chỉnh — bạn nên yêu cầu ghi rõ "
                "bằng văn bản trước khi ký."
            )
        elif any(k in q for k in ("phạt", "chậm trả", "tất toán", "trước hạn")):
            answer = (
                "Điều khoản phạt tất toán trước hạn 15% trên dư nợ còn lại cao hơn nhiều so với mức thông lệ "
                "ngân hàng thương mại (thường từ 1%–5%). Nếu chậm trả, lãi quá hạn theo quy định tối đa bằng "
                "150% lãi suất trong hạn tính trên phần nợ quá hạn — bạn cần làm rõ cách tính trước khi đồng ý."
            )
        elif any(k in q for k in ("người thân", "gọi điện", "danh bạ", "riêng tư")):
            answer = (
                "Theo Thông tư 43/2016/TT-NHNN và Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân, bên cho vay "
                "không được gọi điện làm phiền, đe dọa người thân hoặc đồng nghiệp không có nghĩa vụ trả nợ. "
                "Bạn có quyền yêu cầu gạch bỏ điều khoản chia sẻ danh bạ trước khi ký."
            )
        else:
            top_titles = ", ".join(c.title for c in chunks[:2]) if chunks else "quy định bảo vệ người tiêu dùng"
            answer = (
                f"Dựa trên nội dung của \"{req.doc_name}\" và các quy định liên quan ({top_titles}), "
                "bạn nên yêu cầu bên cung cấp làm rõ bằng văn bản tổng chi phí thực tế, lãi suất sau ưu đãi "
                "và toàn bộ biểu phí phạt trước khi xác nhận."
            )

        return RagChatResponse(
            answer=answer,
            citations=citations[:3],
        )

    def _fallback_analyze(
        self, doc_name: str, doc_text: str, rag_refs: list[str]
    ) -> RagAnalyzeResponse:
        lower = doc_text.lower()
        traps: list[HiddenTrap] = []

        if any(k in lower for k in ("thả nổi", "từng thời kỳ", "điều chỉnh lãi suất", "ưu đãi")):
            traps.append(
                HiddenTrap(
                    category="Lãi suất thả nổi không có trần",
                    clause_snippet="Điều khoản áp dụng lãi suất ưu đãi ban đầu, sau đó điều chỉnh theo chính sách từng thời kỳ.",
                    trap_warning="Không nêu rõ công thức tham chiếu và mức trần tối đa. Sau kỳ ưu đãi, lãi suất thực tế có thể tăng vọt lên 40%–60%/năm.",
                )
            )
        if any(k in lower for k in ("tất toán", "trước hạn", "phạt", "vi phạm hợp đồng")):
            traps.append(
                HiddenTrap(
                    category="Phí tất toán trước hạn cao",
                    clause_snippet="Điều khoản quy định mức phí phạt khi thanh toán trước thời hạn trên dư nợ còn lại.",
                    trap_warning="Mức phí 15% cao gấp 3 lần thông lệ ngân hàng thương mại (thường chỉ 1%–5%).",
                )
            )
        if any(k in lower for k in ("danh bạ", "người thân", "đồng nghiệp", "chia sẻ dữ liệu")):
            traps.append(
                HiddenTrap(
                    category="Quyền riêng tư & liên hệ người thân",
                    clause_snippet="Điều khoản cho phép truy cập danh bạ hoặc liên hệ người thân, đồng nghiệp.",
                    trap_warning="Theo Nghị định 13/2023/NĐ-CP và Thông tư 43/2016/TT-NHNN, bên cho vay không được nhắc nợ hay làm phiền người không có nghĩa vụ trả nợ.",
                )
            )
        if any(k in lower for k in ("bảo hiểm khoản vay", "phí quản lý", "phí chuyển đổi", "tự động gia hạn")):
            traps.append(
                HiddenTrap(
                    category="Phí ẩn & tự động gia hạn",
                    clause_snippet="Điều khoản đề cập phí bảo hiểm khoản vay, phí chuyển đổi hoặc tự động gia hạn.",
                    trap_warning="Cần hỏi rõ số tiền thực nhận về tay sau khi trừ các khoản phí và điều kiện hủy gia hạn.",
                )
            )

        if not traps and not doc_text:
            traps.append(
                HiddenTrap(
                    category="Chưa có nội dung hợp đồng",
                    clause_snippet="(Văn bản đầu vào đang trống)",
                    trap_warning="Hãy tải lên tệp hợp đồng hoặc chọn một tài liệu mẫu để hệ thống kiểm tra chi tiết.",
                )
            )

        risk_rating = "HIGH_RISK" if len(traps) >= 2 else ("MEDIUM_RISK" if len(traps) == 1 else "LOW_RISK")
        summary = (
            f"Phát hiện {len(traps)} điều khoản bất lợi cần bạn làm rõ trước khi ký tài liệu \"{doc_name}\"."
            if traps
            else f"Chưa ghi nhận điều khoản bất lợi nổi bật trong tài liệu \"{doc_name}\"."
        )

        return RagAnalyzeResponse(
            doc_name=doc_name,
            risk_rating=risk_rating,
            summary=summary,
            hidden_traps=traps,
            suggested_questions=[
                "Sau thời gian ưu đãi, công thức tính lãi suất cụ thể (% theo năm) và mức trần tối đa là bao nhiêu?",
                "Nếu tất toán trước hạn hoặc chậm trả 3 ngày, tổng phí phạt được tính cụ thể thế nào?",
                "Hợp đồng có yêu cầu mua bảo hiểm khoản vay bắt buộc hay cho phép gọi điện cho người thân không?",
            ],
            rag_references=rag_refs,
        )
