# FinGuard AI — Project Analysis, Evidence Verification & 10-Slide Pitch Deck Outline

> [!NOTE]
> Mọi số liệu kỹ thuật, kết quả benchmark AI, cơ chế bảo mật và trích dẫn nguồn bên ngoài trong tài liệu này đều được đối chiếu trực tiếp từ source code, báo cáo đánh giá thực tế (`ai_engine/evaluation/reports/latest_report.json`), bộ test tự động đang chạy và cổng thông tin chính thống Việt Nam.

---

## Phần 1 — Project Analysis Report (Phase 1)

### 1.1. Product Analysis
- **Tổng quan dự án:** **FinGuard AI** (*"Lá chắn tài chính số toàn diện"*) là ứng dụng web full-stack hỗ trợ người dùng Việt Nam tự bảo vệ tiền và ra quyết định tài chính an toàn tại **3 khoảnh khắc rủi ro cao nhất**: (1) Trước khi chuyển tiền, (2) Trước khi ký hợp đồng / vay / mua lớn, và (3) Khi phát hiện giao dịch lạ hoặc lỡ bị lừa đảo.
- **Đối tượng người dùng mục tiêu:** Người dùng ví điện tử / ngân hàng số tại Việt Nam (sinh viên, nhân viên văn phòng, gia đình có người lớn tuổi) thường xuyên giao dịch trực tuyến và tiếp xúc với tin nhắn/link lạ, mã QR thanh toán, hợp đồng vay tiêu dùng hoặc thẻ tín dụng.
- **Bài toán giải quyết:**
  1. Lừa đảo công nghệ cao giả danh cơ quan nhà nước/ngân hàng, link phishing, mã QR độc hại.
  2. Hợp đồng vay/trả góp/bảo hiểm cài bẫy lãi suất thả nổi, phí tất toán trước hạn hoặc ép mua bảo hiểm.
  3. Sự hoảng loạn trong "khung giờ vàng" sau khi mất tiền: thiếu công cụ khóa bảo vệ nhanh và đóng gói bằng chứng thành đơn trình báo đúng chuẩn.
- **Các tính năng cốt lõi & USP:**
  1. **Chuyển tiền an toàn (Dual-Layer Shield):** Kết hợp quét lừa đảo (tin nhắn, URL, dán thẳng `Ctrl+V` ảnh chụp/QR/tài liệu đa định dạng xử lý trên RAM) **cùng lúc** với đối chiếu hạn mức ví & cố vấn dòng tiền; hỗ trợ hành động khép kín (*Xác nhận chuyển* hoặc *Chặn & Lập đơn trình báo*).
  2. **Hợp đồng & Cố vấn khả năng chi trả (2-Step Gated Flow):** Bước 1 đọc 7 nhóm định dạng (Word, Excel, PowerPoint, PDF, Markdown, Text, Ảnh ≤ 15MB) để soi bẫy điều khoản + hỏi đáp có trích dẫn nguồn pháp lý VN; Bước 2 mở khóa đối chiếu thu nhập & quỹ dự phòng.
  3. **Ứng cứu khẩn cấp & Xuất Đơn trình báo PDF thật:** 3 bước (Khóa thẻ + Hotline 156/A05/MoMo → Gom tự động bằng chứng → Xuất file PDF tiếng Việt bằng `PDFKit`).
  4. **Cá nhân hóa tác động trực tiếp lên hệ thống:** Mức bảo vệ (`An toàn tối đa` / `Thận trọng vừa phải` / `Chủ động tăng trưởng`), thu nhập tháng và ngưỡng giao dịch trực tiếp thay đổi ngân sách tháng (`60%/70%/80%`), ngưỡng cảnh báo tốc độ tiêu (`10%/20%/30%`) và ngưỡng gắn cờ giao dịch đêm (`1tr/2tr/3,5tr`).
  5. **Bot Cố vấn AI nổi hít mép màn hình & Quản lý ví/Nhập sao kê CSV.**

### 1.2. AI Architecture & Benchmark Analysis
- **Mô hình & Provider:** Google Gemini (`gemini-2.5-flash` ở runtime local; benchmark live trên `gemini-3.5-flash-lite`) qua `google-genai` SDK với `temperature = 0.2`, ép đầu ra JSON chuẩn hóa bằng **Pydantic Structured Output** (`ScamAnalysisOutput`, `ContractAnalysisOutput`, `AdvisorOutput`, `IncidentSummaryOutput`).
- **Kiến trúc RAG chuyên miền cố định (Read-Only Fixed Domain RAG):**
  - **2 kho tri thức chỉ đọc** ở runtime: `scam_domain_kb` (**49 chunks**) và `finance_rules_kb` (**36 chunks**) = **85 chunks** tổng cộng, trong đó **30 chunks gắn đường link nguồn chính thống** (`vanban.chinhphu.vn`, `bocongan.gov.vn`, `ssc.gov.vn`, `antoanthongtin.vn`, `ntrust.vn`).
  - **Hybrid BM25-RRF Tiếng Việt:** Kết hợp chuẩn hóa không dấu tiếng Việt (`fold_vietnamese`), stopwords, bigrams, BM25 + RRF fusion và title boost.
- **AI Guardrails xác định (Deterministic):**
  - `validate_and_filter_citations()`: Đối chiếu từng mã trích dẫn với 85 chunks KB, loại bỏ 100% trích dẫn bịa đặt.
  - `detect_prompt_injection()` + `<UNTRUSTED_DATA>` delimiter: Chặn Prompt Injection, System Prompt Leak, Knowledge Poisoning.
  - `scrub_pii_for_llm()` & `guard_llm_output()`: Lọc sạch CCCD, SĐT VN, thẻ/STK, Email, OTP, JWT, API key **trước khi gửi sang Gemini** (vẫn giữ nguyên URL để phát hiện phishing).
  - `check_advisor_abstain_reason()`: Bắt buộc từ chối suy đoán khi thiếu thu nhập hoặc số tiền.
- **Hạn chế AI (Nêu minh bạch):**
  - Chạy live Gemini eval mới kiểm chứng trên **9 ca held-out `test`** (để tối ưu quota), trong khi bộ benchmark đầy đủ là **120 cases** (82 truy vấn RAG, 36 ca phân loại, 20 ca adversarial/safety, 15 ca multimodal).
  - Môi trường local hiện dùng `memory-fallback` Hybrid BM25-RRF (ChromaDB đã tích hợp sẵn khi cài đủ dependency trên container production).
  - Chưa tích hợp API tra cứu thời gian thực của NAPAS/ngân hàng để xác minh tên chủ tài khoản đích.

### 1.3. Backend & Security Analysis (Phân loại rõ trạng thái triển khai)

| Hạng mục | Trạng thái | Chi tiết xác thực từ mã nguồn |
| :--- | :---: | :--- |
| **NestJS Modular REST API + TypeORM + PostgreSQL 17** | **Implemented & Verified** | 7 bảng (`users`, `user_personas`, `transactions`, `scam_scans`, `user_documents`, `incident_reports`, `audit_logs`), 5 indexes, migration `InitFinGuardSchema1764700000000`, `synchronize: false` trên prod. |
| **HttpOnly Cookie Auth + Global `JwtAuthGuard` + Anti-IDOR** | **Implemented & Verified** | Cookie `finguard_session` (`HttpOnly`, `SameSite=Lax`, `Secure` prod), fallback Bearer cho Swagger/API; lọc `user_id` trên mọi truy vấn; `POST /auth/logout` xóa cookie. |
| **AES-256-GCM Column-Level Encryption** | **Implemented & Verified** | `EncryptedTextTransformer` mã hóa `scam_scans.original_content_masked`, `user_documents.raw_text_masked`, `incident_reports.executive_summary` (IV 12-byte + AuthTag 16-byte, prefix `enc:v1:`). |
| **DLP Headers, Rate Limit, Magic-bytes & Log Redaction** | **Implemented & Verified** | `helmet()`, strict `CORS_ORIGINS`, `Cache-Control: no-store, private`, `@nestjs/throttler`, `ValidationPipe(whitelist, forbidNonWhitelisted)`, `validateUploadedFileMagicBytes` + Zip-Bomb guard, `redactSensitiveForLog`. |
| **Internal Service Auth (`X-Internal-Api-Key`)** | **Implemented & Verified** | Bảo vệ toàn bộ endpoint `/api/v1/ai/*` trên AI Engine FastAPI. |
| **Automated Security & E2E Verification** | **Implemented & Verified** | Backend `npm run test:unit`: **5/5 PASS**; AI Engine `pytest`: **22/22 PASS** (19 core + 3 DLP); 12-step Live E2E (Frontend → Backend Postgres → AI Engine → PDF): **12/12 PASS**. |
| **Docker Prod + Caddy HTTPS + GitHub Actions AWS Deploy** | **Implemented, Not Live-Deployed Yet** | Đã có `Dockerfile` hardened, `docker-compose.prod.yml`, `deploy/aws/Caddyfile`, `.github/workflows/deploy-aws.yml`; chưa trỏ domain công khai thực tế lên EC2 trong phiên local. |
| **AWS KMS Key Rotation, Refresh Token Rotation, NAPAS/MoMo Core Hook** | **Planned (Roadmap)** | Đã thiết kế kiến trúc trong kế hoạch DLP & Roadmap mở rộng, chưa triển khai code production. |

---

## Phần 2 — Evidence & Claim Verification Table (Phase 3)

| Tuyên bố dùng trên Slide | Số liệu / Bằng chứng chuẩn | Nguồn xác thực trực tiếp |
| :--- | :--- | :--- |
| Thiệt hại lừa đảo trực tuyến VN 2024 | ~**18.900 tỷ đồng**; tỷ lệ nạn nhân **1/220** (`0,45%`) | Hiệp hội An ninh mạng Quốc gia (NCA) / Báo Chính phủ (`baochinhphu.vn`) |
| Thiệt hại 11 tháng đầu năm 2025 | Trên **6.000 tỷ đồng**; giả danh công an/pháp luật đứng đầu; tỷ lệ trình báo sớm còn thấp | Bộ Công an / Cục ATTT (`antoanthongtin.vn`, `sggp.org.vn`) |
| Nâng cấp Hybrid BM25-RRF RAG (82 queries) | `Hit@5`: `93.90% → 98.78%` (`+4.88%`); `Recall@5`: `73.58% → 84.96%` (`+11.38%`); `MRR`: `79.45% → 89.06%`; `nDCG@5`: `67.09% → 80.19%` (`+13.10%`); Miss giảm `5 → 1` | `ai_engine/evaluation/reports/latest_report.json` |
| Phân loại lừa đảo (36 cases offline) | Critical Recall `100%`, Macro F1 `100%`, False Positive Critical `0%` | `ai_engine/evaluation/reports/latest_report.json` |
| Kiểm soát trích dẫn & An toàn AI (20 cases) | Citation Precision `100%`, Fake Citations Leaked `0/5`, Prompt Injection Recall `100%`, SAFE Bypasses `0`, PII Leaks `0`, Advisor Abstain `100%` | `ai_engine/evaluation/reports/latest_report.json` |
| Live Gemini Held-out Eval (9 cases) | Structured Output `100%`, Citation Validity `100%`, Faithfulness `100%`, Correctness `100%` | `ai_engine/evaluation/reports/latest_report.json` |
| Đọc tài liệu đa định dạng trên RAM | `15/15` (`100%`) trên 7 nhóm định dạng + chống Zip-Bomb | `ai_engine/evaluation/reports/latest_report.json` |
| Release Quality Gates & Automated Tests | **18/18** Quality Gates PASS; **22/22** `pytest` PASS; **5/5** Backend Security Unit Tests PASS; **12/12** Live E2E PASS | `latest_report.md`, `backend/test/unit-security.mjs`, `ai_engine/tests/` |
| Cơ sở dữ liệu & Mã hóa thật | PostgreSQL 17 (`finguard_db`), 7 bảng, AES-256-GCM cột nhạy cảm, HttpOnly Cookie `finguard_session`, PDF thật `~45KB` (`%PDF-`) | Live verification trên `:4000` + `backend/src/common/utils/crypto-dlp.util.ts` |

---

## Phần 3 — 10-Slide Content Outline & Presentation Notes (Phase 2)

1. **Slide 1 — Cover:** *FinGuard AI — Lá chắn tài chính số toàn diện ứng dụng AI & RAG chuẩn pháp lý Việt Nam* | MoMo Hackathon 2026 | Đội phát triển & GitHub repo.
   - *Speaker Notes:* Giới thiệu nhanh FinGuard AI — giải pháp phòng vệ tài chính cá nhân xuyên suốt từ lúc sắp chuyển tiền, sắp ký vay cho tới khi cần ứng cứu sự cố, đã chạy full-stack thật với PostgreSQL 17 và AI kiểm chứng 18/18 quality gates.
2. **Slide 2 — Problem (Thực trạng & Nỗi đau):** 3 số liệu thật (18.900 tỷ VNĐ năm 2024 — NCA; >6.000 tỷ 11 tháng 2025 — Bộ Công an; 1/220 người dùng là nạn nhân) + 3 khoảng trống thị trường (lừa đảo trước chuyển khoản, bẫy hợp đồng vay/bảo hiểm, thiếu hồ sơ trình báo trong "khung giờ vàng").
   - *Speaker Notes:* Nhấn mạnh mất tiền không chỉ do bấm link lạ mà còn do ký nhầm hợp đồng lãi thả nổi và hoảng loạn không biết thu thập bằng chứng trình báo thế nào.
3. **Slide 3 — Solution (3 Trụ cột FinGuard AI):** 3 lá chắn hành động khép kín (1. Trước khi trả tiền · 2. Trước khi ký/vay · 3. Ứng cứu khẩn cấp) + lớp nền Cá nhân hóa thật (60/70/80% ngân sách, ngưỡng đêm 1tr–3,5tr) & Bảo mật DLP.
   - *Speaker Notes:* FinGuard không phải chatbot hỏi đáp chung chung mà là lá chắn đặt đúng vào 3 điểm tiền rời khỏi túi người dùng.
4. **Slide 4 — Product Workflow (Hành trình người dùng khép kín):** Sơ đồ 3 luồng nối liền nhau (Dán `Ctrl+V` QR/tin nhắn → Chấm 2 lớp → Chặn & đẩy thẳng bằng chứng sang Hồ sơ trình báo PDF; hoặc Soi hợp đồng Bước 1 → Mở khóa Cố vấn ví Bước 2).
   - *Speaker Notes:* Dẫn dắt giám khảo đi qua một tình huống thực tế: nhận link phạt nguội 2,5 triệu → AI chặn trong vài giây → 1 bấm khóa thẻ & xuất đơn trình báo PDF có sẵn timeline.
5. **Slide 5 — Technical Architecture:** Sơ đồ kiến trúc End-to-End (Next.js 14 Frontend → NestJS API Gateway + DLP Middleware → PostgreSQL 17 mã hóa AES-256-GCM ↔ FastAPI AI Engine + Hybrid BM25-RRF 85 chunks + Guardrails + Gemini API).
   - *Speaker Notes:* Giải thích lý do tách 3 tầng rõ ràng: NestJS lo bảo mật/JWT/DB/PDF, Python AI Engine xử lý file trên RAM + Hybrid RAG chỉ đọc + lọc PII trước khi gọi Gemini.
6. **Slide 6 — AI Benchmark & Quality Gates:** Biểu đồ so sánh **Baseline vs. Hybrid BM25-RRF Tiếng Việt** (82 queries: Hit@5 `93.9% → 98.8%`, Recall@5 `73.6% → 85.0%`, MRR `79.5% → 89.1%`, nDCG@5 `67.1% → 80.2%`) + bảng tổng hợp 18/18 Release Quality Gates (Scam Recall 100%, Citation Precision 100%, Prompt Injection Recall 100%, Live Gemini 9 ca held-out 100%).
   - *Speaker Notes:* Nêu rõ phương pháp chia tập `dev`/`test` độc lập trên 120 cases và minh bạch giới hạn Live Gemini chạy trên 9 ca held-out để tiết kiệm quota, đồng thời khẳng định mọi thay đổi AI đều phải qua 18 cổng kiểm định.
7. **Slide 7 — Backend Security & Data Leakage Prevention (DLP):** Sơ đồ phòng thủ 4 lớp (HttpOnly Cookie + No-Cache → Global JWT + Anti-IDOR + Rate Limit + Magic-bytes → AES-256-GCM DB Column Encryption → Pre-LLM PII Scrubber & Read-Only KB) + kết quả test thực tế (`5/5` security unit tests, `22/22` pytest, `12/12` Live E2E). Nêu rõ: *giảm thiểu tối đa rủi ro rò rỉ theo chiều sâu, không tuyên bố an toàn tuyệt đối*.
   - *Speaker Notes:* Nhấn mạnh dữ liệu tài chính cực kỳ nhạy cảm nên team áp dụng phòng thủ chiều sâu: cookie HttpOnly chống XSS, mã hóa AES-256-GCM trong DB và xóa sạch CCCD/SĐT/OTP trước khi nội dung đi ra Gemini.
8. **Slide 8 — Live Product Demo (Ảnh chụp ứng dụng thật):** Trình bày 4 ảnh chụp thật từ `http://localhost:3000`: (1) Login/Register, (2) Trung tâm bảo vệ & 3 luồng, (3) Chuyển tiền an toàn với cảnh báo 2 lớp thực tế, (4) Hợp đồng & Ứng cứu PDF.
   - *Speaker Notes:* Toàn bộ là ảnh chụp trực tiếp từ bản chạy thật nối PostgreSQL 17 và Gemini, không phải mockup tĩnh; sẵn sàng demo trực tiếp trên sân khấu.
9. **Slide 9 — Impact, MoMo Integration & Roadmap:** Giá trị người dùng, mô hình tích hợp 2 lớp độ trễ thấp vào MoMo (Lớp 1 rule + BM25 `<50ms`, Lớp 2 LLM khi nghi vấn) và phân biệt rõ **Đã hoàn thành** vs. **Lộ trình tiếp theo** (Deploy AWS Live + KMS, Cảnh báo STK cộng đồng ẩn danh, Family Guardian cho người lớn tuổi, Tích hợp tra soát NAPAS/156).
   - *Speaker Notes:* Giải thích bài toán scale khi tích hợp vào siêu ứng dụng hàng chục triệu người dùng: lọc nhanh ở lớp rule trước để kiểm soát chi phí và độ trễ.
10. **Slide 10 — Conclusion & Q&A:** 4 điểm khác biệt cốt lõi (RAG pháp lý VN 98.8% Hit@5 · 18/18 Quality Gates · DLP 4 lớp + PostgreSQL 17 · 3 luồng sản phẩm khép kín) + GitHub URL + thông tin liên hệ & Q&A.
    - *Speaker Notes:* Chốt lại thông điệp "FinGuard AI — Lá chắn tài chính số toàn diện" và mời ban giám khảo đặt câu hỏi hoặc thử trực tiếp trên demo.
