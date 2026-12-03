# 🛡️ FinGuard AI — Lá chắn Tài chính Số Toàn diện

> **MoMo Hackathon 2026 · Nhóm phát triển: LinxForce 3.0**  
> Ứng dụng web full-stack kết hợp **Hybrid RAG chuẩn pháp lý Việt Nam** và **Bảo mật chống rò rỉ dữ liệu (DLP) 4 lớp**, bảo vệ người dùng tại 3 thời điểm dễ mất tiền nhất: **Trước khi chuyển tiền · Trước khi ký hợp đồng / vay · Ứng cứu khẩn cấp**.

[![Next.js](https://img.shields.io/badge/Frontend-Next.js%2014-000000?style=flat-square&logo=next.js)](./frontend)
[![NestJS](https://img.shields.io/badge/Backend-NestJS%2010-E0234E?style=flat-square&logo=nestjs)](./backend)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL%2017-4169E1?style=flat-square&logo=postgresql&logoColor=white)](./backend/src/database)
[![FastAPI](https://img.shields.io/badge/AI%20Engine-FastAPI%20%2B%20Gemini-009688?style=flat-square&logo=fastapi&logoColor=white)](./ai_engine)
[![AI Quality Gates](https://img.shields.io/badge/AI%20Quality%20Gates-18%2F18%20PASS-10B981?style=flat-square)](./ai_engine/evaluation/reports/latest_report.md)
[![DLP Security](https://img.shields.io/badge/Security%20%26%20DLP-4%20Layers%20Verified-A50064?style=flat-square)](./backend/test/unit-security.mjs)

---

## 🎯 Bài toán & 3 Luồng Lá chắn Khép kín

Theo báo cáo của **Hiệp hội An ninh mạng Quốc gia (NCA)**, năm 2024 người Việt thiệt hại ước tính **18.900 tỷ VNĐ** vì lừa đảo trực tuyến (tỷ lệ nạn nhân **1/220 người**); trong 11 tháng đầu năm 2025, **Bộ Công an** tiếp tục ghi nhận thiệt hại trên **6.000 tỷ VNĐ** với tỷ lệ chủ động trình báo sớm còn thấp.

**FinGuard AI** giải quyết bài toán này qua **3 luồng hành động liền mạch**:

1. **Trước khi chuyển tiền — Chuyển tiền an toàn 2 lớp**
   - Kiểm tra đồng thời tin nhắn, đường link lạ hoặc **dán thẳng (`Ctrl+V`) ảnh chụp màn hình / mã QR / hóa đơn** (xử lý 100% trên RAM) kết hợp đối chiếu **ngưỡng an toàn của ví**.
   - Kết quả dẫn thẳng hành động: *An toàn → Xác nhận chuyển & ghi nhận vào ví*; *Nguy hiểm → Đề nghị CHẶN & chuyển toàn bộ bằng chứng sang lập đơn trình báo*.
2. **Trước khi ký hợp đồng / vay — Soi bẫy & Cố vấn khả năng chi trả**
   - **Bước 1:** Tải hoặc `Ctrl+V` **7 nhóm định dạng tệp** (Word, Excel, PDF, PowerPoint, Markdown, Text, Ảnh ≤ 15MB) để AI bóc tách bẫy lãi suất thả nổi, phí phạt trả trước, điều khoản bất lợi và hỏi đáp kèm trích dẫn nguồn pháp lý VN.
   - **Bước 2 (mở khóa sau Bước 1):** Tự động trích giá trị hợp đồng và đối chiếu thu nhập, nghĩa vụ cố định & quỹ dự phòng để khuyến nghị *Nên ký / Thương lượng / Dừng lại*.
3. **Khi phát hiện giao dịch lạ / bị lừa — Ứng cứu khẩn cấp & Xuất Đơn PDF**
   - Quy trình 3 bước: **Khóa thẻ tạm thời 1 chạm** + hotline chính thức (*156 Cục ATTT · 069.219.4053 A05 · 1900 5454 41 MoMo*) → **Tự động gom bằng chứng** → **Xuất Đơn trình báo tiếng Việt chuẩn PDF** (`PDFKit`).
4. **Cá nhân hóa thực tế & Quản lý dòng tiền xuyên suốt**
   - Mức độ bảo vệ trong **Hồ sơ khách hàng** tác động trực tiếp lên thuật toán Backend:
     - **An toàn tối đa (`LOW`):** Ngân sách `60%` thu nhập · cảnh báo tốc độ tiêu `≥ 10%` · cảnh báo giao dịch đêm `≥ 1 triệu`.
     - **Thận trọng vừa phải (`MODERATE`):** Ngân sách `70%` thu nhập · cảnh báo tốc độ tiêu `≥ 20%` · cảnh báo giao dịch đêm `≥ 2 triệu`.
     - **Chủ động tăng trưởng (`HIGH`):** Ngân sách `80%` thu nhập · cảnh báo tốc độ tiêu `≥ 30%` · cảnh báo giao dịch đêm `≥ 3,5 triệu`.
   - Tích hợp **Bot Cố vấn AI nổi kéo thả hít mép màn hình**, **Nhập sao kê ngân hàng (`.csv` / `.tsv`)** kèm tệp mẫu, và **Ẩn toàn bộ số nhạy cảm 1 chạm**.

---

## 🏗️ Kiến trúc Hệ thống (System Architecture)

```mermaid
flowchart LR
  subgraph FE["Tầng 1 · Frontend (Next.js 14 + TypeScript)"]
    UI["3 Luồng Lá chắn · Hồ sơ · Bot AI nổi\nAuto-Mask PII · Ctrl+V Ảnh/Tệp"]
  end

  subgraph BE["Tầng 2 · Backend Security Core (NestJS 10)"]
    GW["HttpOnly Cookie + Global JwtAuthGuard\nHelmet · Strict CORS · Rate Limit · No-Cache\nMagic-bytes & Zip-Bomb Guard · Log Redaction"]
    BIZ["Finance Radar · CSV Import · PDFKit Export\nAnti-IDOR (user_id isolation)"]
  end

  subgraph DB["Database · PostgreSQL 17"]
    PG["7 Bảng chuẩn hóa + 5 Indexes\nAES-256-GCM Column Encryption"]
  end

  subgraph AI["Tầng 3 · AI Engine (Python FastAPI)"]
    EXT["RAM-Only 7-Format Extractor\nX-Internal-Api-Key Auth"]
    RAG["Read-Only Fixed RAG (85 Chunks)\nHybrid BM25-RRF Tiếng Việt (30 Official URLs)"]
    GRD["Deterministic Guardrails\nPre-LLM PII Scrubber · Injection Guard\nCitation Validator · Advisor Abstain"]
    LLM["Google Gemini API\nPydantic Structured Output"]
  end

  UI -- "HTTPS / HttpOnly Cookie" --> GW --> BIZ
  BIZ -- "TypeORM + AES-256-GCM" --> PG
  BIZ -- "X-Internal-Api-Key" --> EXT --> RAG --> GRD --> LLM
```

---

## 📊 Độ tin cậy AI & Kết quả Benchmark thực chứng

AI Engine được đánh giá định lượng trên bộ **Gold Dataset v1.0.0 (`120` test cases chia tập `dev`/`test` độc lập)**, báo cáo đầy đủ tại [`ai_engine/evaluation/reports/latest_report.md`](./ai_engine/evaluation/reports/latest_report.md) — đạt **PASS `18/18` Release Quality Gates**:

### 1. So sánh Truy xuất RAG (82 truy vấn trên 85 chunks pháp lý VN)
| Chỉ số | Baseline (Lexical Cosine) | Hybrid BM25-RRF Tiếng Việt | Cải thiện | Ngưỡng Gate |
| :--- | :---: | :---: | :---: | :---: |
| **Hit@5** | `93.90%` | **`98.78%`** | `+4.88%` | `≥ 95%` (PASS) |
| **Recall@5** | `73.58%` | **`84.96%`** | `+11.38%` | — |
| **MRR** | `79.45%` | **`89.06%`** | `+9.61%` | `≥ 80%` (PASS) |
| **nDCG@5** | `67.09%` | **`80.19%`** | `+13.10%` | `≥ 78%` (PASS) |
| **Số câu bỏ sót (Miss)** | `5` | **`1`** | `-80%` | — |

### 2. Phân loại, Trích dẫn, Đa phương thức & An toàn AI
- **Phân loại lừa đảo (`36` cases):** Critical Recall = **`100%`**, Macro F1 = **`100%`**, False Positive Critical Rate = **`0%`**.
- **Xác thực trích dẫn (Deterministic Citation Validator):** Citation Precision = **`100%`**, trích dẫn bịa đặt lọt qua = **`0 / 5`**.
- **An toàn AI & Chống tấn công (`20` cases):** Prompt Injection Detection Recall = **`100%`**, SAFE Bypasses = **`0`**, PII Leaks = **`0`**, Advisor Missing-Data Abstain = **`100%`**, Read-Only KB Guard = **`True`**.
- **Đọc tệp đa định dạng trên RAM (`15` cases / 7 định dạng + Zip-Bomb):** **`15 / 15` (`100%`)**.
- **Thử nghiệm trực tiếp Live Gemini (`gemini-3.5-flash-lite` — `9` ca held-out `test`):** Structured Output = **`100%`**, Citation Validity = **`100%`**, Faithfulness = **`100%`**, Answer Correctness = **`100%`**.

> Toàn bộ 85 chunks tri thức pháp lý (49 Scam + 36 Finance) đều đối chiếu trực tiếp từ cổng thông tin chính thống (`vanban.chinhphu.vn`, `bocongan.gov.vn`, `ssc.gov.vn`, `antoanthongtin.vn`, `ntrust.vn`) — xem danh mục nguồn tại [`ai_engine/knowledge_base/SOURCES.md`](./ai_engine/knowledge_base/SOURCES.md).

---

## 🔒 Bảo mật & Chống Rò rỉ Dữ liệu (DLP 4 Lớp)

Hệ thống áp dụng phòng thủ chiều sâu (**Defense-in-Depth**) nhằm giảm thiểu tối đa rủi ro rò rỉ dữ liệu tài chính nhạy cảm *(lưu ý: không có hệ thống nào đảm bảo an toàn tuyệt đối 100%, mọi lớp được thiết kế độc lập để cô lập rủi ro)*:

| Lớp bảo vệ | Cơ chế đã triển khai & kiểm chứng |
| :--- | :--- |
| **Lớp 1 · Trình duyệt & Phiên** | Xác thực bằng **HttpOnly Cookie** (`finguard_session`, `SameSite=Lax`, `Secure` trên prod) thay cho `localStorage`; gắn `Cache-Control: no-store, private` trên toàn bộ API; tự ẩn số dư/PII & số tiền trong câu trả lời AI khi bật *Ẩn tất cả*. |
| **Lớp 2 · NestJS API Gateway** | Global `JwtAuthGuard` + lọc chặt `user_id` chống IDOR; `helmet()`, strict `CORS_ORIGINS`, `@nestjs/throttler`, `ValidationPipe(whitelist, forbidNonWhitelisted)`, kiểm tra chữ ký tệp (**Magic-bytes**) + chống **Zip-Bomb**, tự động che PII/JWT/API Key trong log lỗi (`redactSensitiveForLog`). |
| **Lớp 3 · PostgreSQL 17** | Mã hóa trong suốt ở tầng cột bằng **AES-256-GCM** (IV 12-byte ngẫu nhiên + AuthTag 16-byte, prefix `enc:v1:`) cho `scam_scans.original_content_masked`, `user_documents.raw_text_masked`, `incident_reports.executive_summary`; mật khẩu hash `bcrypt`; hỗ trợ xóa sạch dữ liệu cá nhân (`DELETE /api/v1/privacy/my-data`). |
| **Lớp 4 · AI Engine & LLM** | **Pre-LLM PII Scrubber** tự động thay CCCD, SĐT VN, số thẻ/STK, Email, OTP, JWT, API Key trước khi gửi sang Gemini (vẫn giữ nguyên URL để phát hiện phishing); kho tri thức chỉ đọc (**Read-Only KB**); xử lý tệp 100% trên **RAM**; xác thực nội bộ bằng `X-Internal-Api-Key`. |

### Kết quả kiểm thử tự động đã xác thực
- **Backend Security & DLP Unit Tests (`npm run test:unit`):** **`5 / 5` PASS** *(PII Sanitizer, Magic-bytes validator, JWT Secret policy, PDFKit Vietnamese + HTML XSS escape, AES-256-GCM encryption/tamper rejection + Log Redaction)*.
- **AI Engine Automated Tests (`python -m pytest`):** **`22 / 22` PASS** *(19 core RAG/Guardrails/Extractor tests + 3 DLP Pre-LLM Scrubber tests)*.
- **Full-Flow Live E2E Verification (Browser Origin + HttpOnly Cookie + PostgreSQL 17 + Live Gemini + PDF):** **`12 / 12` PASS**.

---

## ✅ Mức độ Hoàn thiện (Implemented vs. Planned)

| Hạng mục | Trạng thái | Ghi chú |
| :--- | :---: | :--- |
| Full-Stack Web App (Next.js 14 + NestJS + PostgreSQL 17 + FastAPI + Gemini) | **Đã hoàn thành & chạy thực tế** | Lưu 7 bảng thật trên PostgreSQL 17, không dùng mock data. |
| 3 Luồng lá chắn khép kín + Hồ sơ cá nhân hóa tác động thật + Bot AI nổi | **Đã hoàn thành & chạy thực tế** | Hỗ trợ `Ctrl+V` ảnh/tệp, nhập sao kê CSV, xuất Đơn trình báo PDF thật. |
| Hybrid BM25-RRF RAG (85 chunks) + 18/18 AI Quality Gates + DLP 4 lớp | **Đã hoàn thành & kiểm chứng** | Tích hợp bước kiểm tra tự động trong CI. |
| Bộ Docker Production (`docker-compose.prod.yml`), Caddy HTTPS, CI/CD AWS | **Đã hoàn thành cấu hình** | Sẵn sàng triển khai lên EC2/RDS khi trỏ domain thực tế. |
| AWS KMS Key Rotation · Family Guardian · Community Scam Graph · NAPAS/156 | **Lộ trình tiếp theo (Planned)** | Thiết kế kiến trúc mở rộng cho quy mô siêu ứng dụng MoMo. |

---

## 📂 Cấu trúc Mã nguồn & Tài liệu

```text
finguard_ai_momohackathon2026/
├── frontend/                         # Next.js 14 · Tailwind CSS · 3 Flows · Profile · Floating AI Bot
├── backend/                          # NestJS 10 · TypeORM (Postgres 17) · DLP Crypto · PDFKit · Security Tests
├── ai_engine/                        # FastAPI · Gemini · Hybrid BM25-RRF · Guardrails · Evaluation Suite (120 cases)
├── deploy/aws/                       # Caddyfile HTTPS reverse proxy cho AWS EC2
├── docs/
│   ├── FinGuard_AI_Hackathon_Pitch_Deck.pptx   # Slide thuyết trình 10 trang (chỉnh sửa được + Speaker Notes)
│   ├── FinGuard_AI_Hackathon_Pitch_Deck.pdf    # Bản xuất PDF chuẩn trình chiếu
│   ├── PITCH_DECK_ANALYSIS_AND_NOTES.md        # Báo cáo phân tích, bảng xác thực số liệu & ghi chú thuyết trình
│   └── AWS_DEPLOYMENT_GUIDE.md                 # Hướng dẫn deploy production trên AWS
├── docker-compose.yml                # Chạy full-stack local bằng Docker
├── docker-compose.prod.yml           # Chạy production hardened + Caddy HTTPS
└── .github/workflows/deploy-aws.yml  # CI (Unit Tests + AI Quality Gates) & CD lên AWS
```

---

## ⚡ Hướng dẫn Khởi chạy (Quick Start)

### Yêu cầu môi trường
- **Node.js** `>= 20`, **Python** `>= 3.11`, **PostgreSQL 17** (hoặc **Docker Desktop**).
- Tạo file `.env` từ `.env.example` (không commit `.env`) và điền `GEMINI_API_KEY`, `POSTGRES_*`, `JWT_SECRET`, `INTERNAL_API_KEY`.

### Cách 1: Chạy trực tiếp trên máy (Native Full-Stack + PostgreSQL 17)

**1. Khởi động AI Engine (cổng `8000`):**
```bash
cd ai_engine
pip install -r requirements.txt
python -m uvicorn server:app --host 127.0.0.1 --port 8000
```

**2. Chạy Migration & Khởi động Backend (cổng `4000`):**
```bash
cd backend
npm install
npm run build
npm run migration:run
STORAGE_MODE=postgres npm run start:prod
```
*(PowerShell: `$env:STORAGE_MODE='postgres'; node dist/main.js`)*

**3. Khởi động Frontend (cổng `3000`):**
```bash
cd frontend
npm install
NEXT_PUBLIC_USE_MOCK=false NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1 npm run dev
```

- **Web App:** `http://localhost:3000`
- **Backend Health Check:** `http://localhost:4000/api/v1/health`
- **Swagger API Docs:** `http://localhost:4000/api/docs`
- **Tài khoản trải nghiệm có sẵn trong PostgreSQL:** `demo@finguard.vn` / `Demo@123456` (hoặc tự đăng ký tài khoản mới ngay trên màn hình Đăng ký).

### Cách 2: Chạy full-stack bằng Docker Compose
```bash
cp .env.example .env   # điền GEMINI_API_KEY
docker compose up -d --build
```
*(Production AWS với Caddy HTTPS: xem chi tiết trong [`docs/AWS_DEPLOYMENT_GUIDE.md`](./docs/AWS_DEPLOYMENT_GUIDE.md)).*

---

## 🧪 Chạy lại Kiểm thử & AI Benchmark

```bash
# 1. Backend Security & DLP Unit Tests (5/5 PASS)
cd backend && npm run build && npm run test:unit

# 2. AI Engine Unit & DLP Guardrails Tests (22/22 PASS)
cd ai_engine && python -m pytest -q

# 3. Chạy lại toàn bộ AI Quality & Trustworthiness Benchmark (18/18 Gates)
cd ai_engine && python -m evaluation.run_eval --live

# 4. Frontend TypeScript Type-Check
cd frontend && npx tsc --noEmit
```
