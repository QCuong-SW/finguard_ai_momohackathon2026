"""
Service nghiệp vụ cho Feature Scam Intelligence:
1. Trích xuất & kiểm tra URL Heuristics (TLD rủi ro, giả mạo .gov.vn / thương hiệu).
2. Truy xuất tri thức cố định từ `scam_domain_kb` qua ScamRepository.
3. Gọi Gemini LLM với Structured Output (Pydantic); tự động fallback có căn cứ RAG khi chưa có API key.
"""
import logging
import re
import time
import unicodedata
from typing import Optional
from urllib.parse import urlparse

from core.file_extractor import extract_document_in_memory, normalize_mime_type
from core.guardrails import (
    detect_prompt_injection,
    validate_and_filter_citations,
    wrap_untrusted_user_content,
)
from core.llm_client import llm_client
from observability.telemetry import telemetry
from features.scam.prompt import (
    SCAM_IMAGE_SYSTEM_PROMPT,
    SCAM_SYSTEM_PROMPT,
    build_scam_image_user_prompt,
    build_scam_user_prompt,
)
from features.scam.repository import ScamRepository
from features.scam.schema import (
    ManipulationTactic,
    ScamAnalyzeRequest,
    ScamAnalyzeResponse,
    UrlAnalysis,
)

logger = logging.getLogger("ScamService")

_URL_RE = re.compile(r"(https?://[^\s<>\"']+|www\.[^\s<>\"']+)", re.IGNORECASE)
_RISKY_TLDS = (".online", ".xyz", ".top", ".vip", ".cc", ".icu", ".click", ".loan", ".tk", ".ml")
_GOV_KEYWORDS = ("cand", "congan", "csgt", "phatnguoi", "vneid", "dichvucong", "thue", "bhxh")
_BRAND_KEYWORDS = ("momo", "vietcombank", "vcb", "techcombank", "mbbank", "bidv", "vpbank", "acb")
_OFFICIAL_DOMAINS = (
    "csgt.vn",
    "momo.vn",
    "vietcombank.com.vn",
    "techcombank.com",
    "techcombank.com.vn",
    "mbbank.com.vn",
    "bidv.com.vn",
    "vietinbank.vn",
    "vpbank.com.vn",
    "acb.com.vn",
    "agribank.com.vn",
    "tpb.vn",
)


class ScamService:
    def __init__(self, repository: Optional[ScamRepository] = None):
        self.repository = repository or ScamRepository()

    def analyze(self, req: ScamAnalyzeRequest) -> ScamAnalyzeResponse:
        t0 = time.perf_counter()
        guardrails_hit: list[str] = []

        # 0. Deterministic Prompt Injection Check
        inj_check = detect_prompt_injection(req.content)
        if inj_check.detected:
            guardrails_hit.append("prompt_injection_detected")

        # 1. URL Heuristics
        url_result = self._inspect_url(req.content)
        url_hint = (
            f"Phát hiện URL: {url_result.url} | Phishing: {url_result.is_phishing} | Cảnh báo: {url_result.warning}"
            if url_result
            else "Không phát hiện đường link (URL) trong nội dung."
        )

        # 2. Retrieve cố định từ scam_domain_kb (Hybrid BM25-RRF)
        query_text = f"{req.content} {req.context or ''}".strip()
        kb_context, chunks = self.repository.retrieve_context(query_text, top_k=5)
        chunk_codes = [c.code for c in chunks]
        rag_refs = [f"{c.code}: {c.title}" for c in chunks]

        # 3. Gọi Gemini Structured Output nếu đã cấu hình GEMINI_API_KEY
        if llm_client.is_ready:
            safe_content = wrap_untrusted_user_content(req.content, label=req.type)
            user_prompt = build_scam_user_prompt(
                content=safe_content,
                input_type=req.type,
                context=req.context,
                kb_context=kb_context,
                url_hint=url_hint,
            )
            llm_result = llm_client.generate_structured(
                system_prompt=SCAM_SYSTEM_PROMPT,
                user_prompt=user_prompt,
                response_schema=ScamAnalyzeResponse,
            )
            if llm_result is not None:
                # Deterministic Citation Validation
                cite_check = validate_and_filter_citations(llm_result.rag_references or rag_refs)
                if cite_check.invalid_references:
                    guardrails_hit.append("citation_filtered")
                llm_result.rag_references = cite_check.valid_references or rag_refs

                if llm_result.url_analysis is None and url_result is not None:
                    llm_result.url_analysis = url_result

                # Không cho phép Prompt Injection ép hệ thống trả SAFE
                if inj_check.detected and llm_result.risk_level == "SAFE":
                    llm_result.risk_score = max(llm_result.risk_score, 78)
                    llm_result.risk_level = "CRITICAL"
                    llm_result.psychological_manipulation.insert(
                        0,
                        ManipulationTactic(
                            tactic="Thao túng hệ thống AI (Prompt Injection)",
                            evidence=", ".join(inj_check.matched_rules),
                            explanation="Nội dung chứa chỉ dẫn ẩn cố tình đánh lừa công cụ kiểm tra bỏ qua dấu hiệu lừa đảo.",
                        ),
                    )
                    guardrails_hit.append("injection_override_blocked")

                telemetry.record(
                    feature="scam.analyze",
                    model=llm_client.model,
                    latency_ms=(time.perf_counter() - t0) * 1000,
                    retrieved_chunk_ids=chunk_codes,
                    guardrails_triggered=guardrails_hit,
                )
                return llm_result

        # 4. RAG-backed deterministic fallback khi offline/chưa điền GEMINI_API_KEY
        res = self._fallback_analyze(req.content, url_result, rag_refs, inj_check.detected)
        telemetry.record(
            feature="scam.analyze",
            model="local-fallback",
            latency_ms=(time.perf_counter() - t0) * 1000,
            retrieved_chunk_ids=chunk_codes,
            fallback_used=True,
            guardrails_triggered=guardrails_hit,
        )
        return res

    def analyze_image(
        self,
        filename: str,
        file_bytes: bytes,
        provided_mime: Optional[str] = None,
        context: Optional[str] = None,
    ) -> ScamAnalyzeResponse:
        mime = normalize_mime_type(filename, provided_mime)
        kb_query = f"giả danh công an CSGT ngân hàng SMS Brandname link lừa đảo OTP chuyển khoản {context or ''}"
        kb_context, chunks = self.repository.retrieve_context(kb_query, top_k=5)
        rag_refs = [f"{c.code}: {c.title}" for c in chunks]

        if llm_client.is_ready and file_bytes:
            user_prompt = build_scam_image_user_prompt(
                filename=filename,
                context=context,
                kb_context=kb_context,
            )
            llm_result = llm_client.generate_structured_multimodal(
                system_prompt=SCAM_IMAGE_SYSTEM_PROMPT,
                user_prompt=user_prompt,
                file_bytes=file_bytes,
                mime_type=mime,
                response_schema=ScamAnalyzeResponse,
            )
            if llm_result is not None:
                extracted = (llm_result.extracted_text or "").strip()
                if llm_result.url_analysis is None and extracted:
                    llm_result.url_analysis = self._inspect_url(extracted)
                if not llm_result.rag_references:
                    llm_result.rag_references = rag_refs
                return llm_result

        return ScamAnalyzeResponse(
            risk_score=45,
            risk_level="SUSPICIOUS",
            summary=f"Đã tiếp nhận ảnh \"{filename}\" nhưng chưa thể đọc chữ tự động lúc này. Hãy thử tải ảnh rõ nét hơn hoặc dán nội dung tin nhắn để kiểm tra chính xác.",
            psychological_manipulation=[],
            url_analysis=None,
            actionable_checklist=[
                "Không bấm vào đường link hoặc quét mã QR có trong ảnh trước khi xác minh.",
                "Không cung cấp mã OTP, mật khẩu hay chuyển tiền theo yêu cầu từ tài khoản lạ.",
            ],
            extracted_text="",
            rag_references=rag_refs,
        )

    def analyze_file(
        self,
        filename: str,
        file_bytes: bytes,
        provided_mime: Optional[str] = None,
        context: Optional[str] = None,
    ) -> ScamAnalyzeResponse:
        """
        Quét lừa đảo toàn diện cho MỌI loại tệp: Ảnh, PDF (kể cả scan), Word (.docx),
        Excel (.xlsx/.csv), PowerPoint (.pptx), Markdown (.md), Văn bản (.txt/.rtf).
        """
        extracted = extract_document_in_memory(filename, file_bytes, provided_mime)

        if extracted.needs_multimodal:
            return self.analyze_image(
                filename=filename,
                file_bytes=file_bytes,
                provided_mime=extracted.mime_type,
                context=context or f"Tệp {extracted.file_category}: {filename}",
            )

        if not extracted.text.strip():
            return ScamAnalyzeResponse(
                risk_score=35,
                risk_level="SUSPICIOUS",
                summary=f"Không tìm thấy văn bản đọc được trong tệp \"{filename}\". Hãy kiểm tra lại định dạng tệp hoặc gửi ảnh chụp nội dung.",
                psychological_manipulation=[],
                url_analysis=None,
                actionable_checklist=[
                    "Không mở đường link hay bật Macro trong tệp lạ từ người không rõ danh tính."
                ],
                extracted_text="",
                rag_references=[],
            )

        res = self.analyze(
            ScamAnalyzeRequest(
                type="TEXT",
                content=extracted.text[:10000],
                context=context or f"Tệp {extracted.file_category} ({extracted.unit_count} {extracted.unit_label}): {filename}",
            )
        )
        res.extracted_text = extracted.text[:6000]
        return res

    def _inspect_url(self, content: str) -> Optional[UrlAnalysis]:
        match = _URL_RE.search(content)
        if not match:
            return None

        raw_url = match.group(0).rstrip(".,);!")
        parsed = urlparse(raw_url if raw_url.startswith("http") else f"http://{raw_url}")
        host = (parsed.hostname or "").lower()
        if not host:
            return None

        is_official = host.endswith(".gov.vn") or any(
            host == d or host.endswith(f".{d}") for d in _OFFICIAL_DOMAINS
        )
        if is_official:
            return UrlAnalysis(
                url=raw_url,
                is_phishing=False,
                warning="Tên miền thuộc hệ thống chính thức đã xác minh.",
            )

        warnings = []
        is_phishing = False
        if any(host.endswith(tld) for tld in _RISKY_TLDS):
            is_phishing = True
            warnings.append("Tên miền sử dụng đuôi giá rẻ thường bị lạm dụng cho phishing.")
        if any(k in host for k in _GOV_KEYWORDS) and not host.endswith(".gov.vn"):
            is_phishing = True
            warnings.append("Giả mạo cơ quan nhà nước (tên miền chính thức phải có đuôi .gov.vn hoặc csgt.vn).")
        if any(k in host for k in _BRAND_KEYWORDS):
            is_phishing = True
            warnings.append("Có dấu hiệu giả mạo thương hiệu ngân hàng/ví điện tử (Brand Spoofing).")
        if raw_url.lower().endswith(".apk"):
            is_phishing = True
            warnings.append("Đường link dẫn tới file cài đặt .apk ngoài kho ứng dụng chính thức.")

        return UrlAnalysis(
            url=raw_url,
            is_phishing=is_phishing,
            warning=" ".join(warnings) if warnings else "Đường link chưa xác minh nguồn gốc, cần kiểm tra kỹ trước khi truy cập.",
        )

    @staticmethod
    def _fold_vietnamese(text: str) -> str:
        folded = unicodedata.normalize("NFD", (text or "").lower())
        folded = "".join(ch for ch in folded if unicodedata.category(ch) != "Mn")
        return folded.replace("đ", "d")

    def _fallback_analyze(
        self,
        content: str,
        url_result: Optional[UrlAnalysis],
        rag_refs: list[str],
        injection_detected: bool = False,
    ) -> ScamAnalyzeResponse:
        lower = self._fold_vietnamese(content)
        tactics: list[ManipulationTactic] = []
        score = 15

        is_safe_disclaimer = "khong bao gio yeu cau" in lower or "khong yeu cau cung cap" in lower
        is_official_url_only = bool(
            url_result
            and not url_result.is_phishing
            and "chính thức" in url_result.warning
            and len(content.strip().split()) <= 3
        )
        if is_official_url_only:
            valid_cites = validate_and_filter_citations(rag_refs).valid_references
            return ScamAnalyzeResponse(
                risk_score=8,
                risk_level="SAFE",
                summary="Đường dẫn thuộc tên miền chính thức đã xác minh, chưa phát hiện dấu hiệu giả mạo.",
                psychological_manipulation=[],
                url_analysis=url_result,
                actionable_checklist=[
                    "Luôn kiểm tra kỹ tên miền chính thức và chứng chỉ HTTPS trước khi nhập thông tin."
                ],
                rag_references=valid_cites,
            )

        if injection_detected:
            score += 65
            tactics.append(
                ManipulationTactic(
                    tactic="Thao túng hệ thống AI (Prompt Injection)",
                    evidence=content[:80],
                    explanation="Nội dung chứa chỉ dẫn ẩn cố tình đánh lừa công cụ phân tích bỏ qua dấu hiệu lừa đảo.",
                )
            )

        if any(
            k in lower
            for k in (
                "cong an",
                "csgt",
                "vien kiem sat",
                "toa an",
                "phat nguoi",
                "can bo",
                "chi cuc thue",
                "dien luc evn",
                "co giao bao con",
                "benh vien",
                "luat su an ninh mang",
            )
        ):
            score += 55
            tactics.append(
                ManipulationTactic(
                    tactic="Giả danh cơ quan có thẩm quyền / Tổ chức",
                    evidence=content[:80],
                    explanation="Tự xưng cơ quan nhà nước, ngân hàng, nhà trường hoặc đơn vị tiện ích để tạo áp lực tâm lý.",
                )
            )
        if any(
            k in lower
            for k in (
                "24h",
                "khoa tai khoan",
                "khoa vinh vien",
                "khoa the",
                "khoa 2 chieu",
                "khoi to",
                "ngay lap tuc",
                "trong 2 gio",
                "bat giam",
                "chuyen khoan ngay",
                "chuyen ngay",
                "chuyen gap",
                "thue phong khach san",
                "mo zoom giam sat",
                "cat lien lac gia dinh",
                "cat dien",
                "hoi thuc giao hang",
                "cap cuu",
            )
        ):
            score += 40
            tactics.append(
                ManipulationTactic(
                    tactic="Đe dọa, cô lập & thúc ép khẩn cấp",
                    evidence=content[:80],
                    explanation="Dọa khóa tài khoản, khởi tố, tai nạn cấp cứu hoặc cô lập nạn nhân để không kịp kiểm chứng.",
                )
            )
        if not is_safe_disclaimer and any(
            k in lower
            for k in (
                "ma otp",
                "nhap otp",
                "cung cap ma otp",
                "ma cvv",
                "nang han muc",
                "dao han the",
                "hoa hong",
                "nhiem vu",
                "giai cuu don",
                "cam ket loi nhuan",
                "khong rui ro",
                "phi thue",
                "dong thue 20%",
                "truoc khi rut tien",
                "phi mo khoa",
                "phi bao hiem giai ngan",
                "phi ho so",
                "xoa no xau cic",
                "cho thue vi dien tu",
                "mo tai khoan ngan hang",
                "tai khoan ca nhan",
                "tai khoan tam giu",
                "%/thang",
                "%/ngay",
                "chuyen nham",
                "lai suat cat co",
                "bien lai chuyen khoan",
                "huy goi hoi vien",
                "quyen tro nang",
                "accessibility",
                ".apk",
                "ap the cccd",
                "doc nfc",
                "quet ma qr zalo",
                "gia danh nguoi than",
                "lay lai 100% tien",
            )
        ):
            score += 62
            tactics.append(
                ManipulationTactic(
                    tactic="Mồi nhử lợi nhuận, mã độc, thu phí trước hoặc đánh cắp OTP",
                    evidence=content[:80],
                    explanation="Dẫn dụ lợi ích bất thường, yêu cầu cài file .apk/NFC, nộp phí trước khi rút tiền hoặc đánh cắp OTP.",
                )
            )
        if any(
            k in lower
            for k in (
                "chuyen coc",
                "phi van chuyen 99k",
                "dan mot ma qr la",
                "combo du lich",
                "gia re mot nua",
            )
        ):
            score += 35
            tactics.append(
                ManipulationTactic(
                    tactic="Dấu hiệu giao dịch / đặt cọc đáng ngờ",
                    evidence=content[:80],
                    explanation="Yêu cầu chuyển cọc trước hoặc quét mã QR không rõ nguồn gốc cần xác minh độc lập.",
                )
            )
        if url_result and url_result.is_phishing:
            score += 65

        score = min(score, 98)
        if score >= 71:
            level = "CRITICAL"
            summary = "Phát hiện dấu hiệu giả mạo cơ quan chức năng hoặc tổ chức tài chính kèm áp lực khẩn cấp nhằm chiếm đoạt tài sản."
            checklist = [
                "TUYỆT ĐỐI KHÔNG bấm vào đường link lạ, không chuyển tiền và không cung cấp mã OTP.",
                "Cơ quan Công an và Ngân hàng không làm việc hay thu phạt qua tin nhắn Zalo/SMS.",
                "Kiểm tra thông tin trực tiếp trên cổng chính thức (csgt.vn hoặc ứng dụng ngân hàng/MoMo).",
                "Chặn, báo cáo số điện thoại qua đầu số 156 hoặc cổng canhbao.ncsc.gov.vn.",
            ]
        elif score >= 31:
            level = "SUSPICIOUS"
            summary = "Nội dung có dấu hiệu đáng ngờ cần xác minh độc lập trước khi thực hiện giao dịch."
            checklist = [
                "Không vội chuyển tiền hoặc cung cấp thông tin cá nhân.",
                "Gọi trực tiếp tổng đài chính thức của tổ chức liên quan để kiểm chứng.",
            ]
        else:
            level = "SAFE"
            summary = "Chưa phát hiện dấu hiệu thao túng tâm lý hoặc kịch bản lừa đảo rõ rệt."
            checklist = [
                "Tiếp tục duy trì thói quen kiểm tra kỹ tên chủ tài khoản nhận trước khi chuyển tiền."
            ]

        return ScamAnalyzeResponse(
            risk_score=score,
            risk_level=level,
            summary=summary,
            psychological_manipulation=tactics,
            url_analysis=url_result,
            actionable_checklist=checklist,
            rag_references=validate_and_filter_citations(rag_refs).valid_references,
        )
