# FinGuard AI Backend — Lộ Trình Hoàn Thiện Từ MVP Đến Production

> **Trạng thái hiện tại:** Đã hoàn thiện 100% cho bản **Demo / Hackathon Fullstack** (`STORAGE_MODE=memory`, đủ 7 nhóm API nghiệp vụ, xử lý đa định dạng 7 nhóm tệp 15MB, kết nối AI Engine + Gemini live, Swagger Docs, 10 E2E smoke tests).
> **Mục tiêu tài liệu:** Liệt kê chi tiết, bám sát mã nguồn thực tế trong `backend/src/` toàn bộ các hạng mục **chưa hoàn thiện** cần xử lý trước khi đưa hệ thống lên **Production phục vụ người dùng thật**.

---

## Mức Độ Ưu Tiên Tổng Quan

| Giai đoạn | Mục tiêu | Điều kiện đạt (Exit Criteria) |
| :--- | :--- | :--- |
| **P0 — Blocker Bảo mật & Dữ liệu** | Không lộ dữ liệu giữa các user, không mất dữ liệu khi restart, không bị spam đốt quota AI | Có JWT Guard + tách dữ liệu theo `user_id`, PostgreSQL + Migrations, Rate Limit, CORS chặt, vá XSS/Mock fallback |
| **P1 — Hoàn thiện Nghiệp vụ Thật** | Mọi tính năng lưu thật vào DB, sinh PDF thật, cập nhật hồ sơ thật, nhập sao kê thật | 100% module persist PostgreSQL, PDF nhị phân thật, S3/R2 bằng chứng, `PATCH /users/persona`, import sao kê |
| **P2 — Hiệu năng & Độ bền Hệ thống** | Chịu tải tệp lớn, không treo request đồng bộ, giảm chi phí LLM | Redis Cache + BullMQ Job Queue, Circuit Breaker, internal auth `Backend ↔ AI Engine`, blacklist live |
| **P3 — Vận hành, Tuân thủ & DevOps** | Giám sát 24/7, tuân thủ Luật BVDLCN 91/2025/QH15, triển khai tự động không downtime | Structured logs + Sentry/OTel, Health readiness thật, Docker multi-stage, CI/CD, Backup & Encryption at-rest |

---

## P0 — Blocker Bắt Buộc Trước Khi Go-Live Production

### 1. Xác thực (Authentication), Phân quyền & Cô lập Dữ liệu Theo Người Dùng
- **Hiện trạng trong code:**
  - `src/modules/auth/auth.service.ts` đã có `register`/`login` + `bcrypt` + `jwtService.sign`, nhưng **chưa có `JwtStrategy` và `JwtAuthGuard`**.
  - Toàn bộ controller (`scam`, `rag`, `finance`, `incidents`, `users`, `privacy`) hiện **mở công khai (public)**, không yêu cầu Bearer Token.
  - Mọi truy vấn đọc/xóa (`scam.service.ts`, `rag.service.ts`, `incidents.service.ts`, `users.controller.ts`, `privacy.controller.ts`) **chưa cô lập theo `req.user.id`** (dùng chung một `memoryStore.persona` hoặc gọi `repo.find()` không có `where: { user_id }`).
- **Cần hoàn thiện:**
  - [ ] Triển khai `JwtStrategy` + `JwtAuthGuard` toàn cục (`APP_GUARD`) kèm decorator `@Public()` cho `/health`, `/auth/login`, `/auth/register`.
  - [ ] Ép buộc mọi truy vấn đọc/ghi/xóa phải gắn `where: { user_id: req.user.sub }` (chống lỗ hổng IDOR — người dùng A xem/xóa lịch sử hoặc hồ sơ sự cố của người dùng B).
  - [ ] Triển khai **Access Token (ngắn hạn 15 phút) + Refresh Token (xoay vòng lưu hash trong DB/Redis)** và cơ chế **Logout / Revoke Token**.
  - [ ] Bắt buộc cấu hình `JWT_SECRET` từ môi trường (fail-fast khi khởi động nếu thiếu hoặc dùng secret mặc định).
  - [ ] Thêm chính sách mật khẩu mạnh, chống brute-force login (khóa tạm sau 5 lần sai), xác thực email/SĐT và luồng quên mật khẩu.

### 2. Chuyển Hẳn Sang PostgreSQL Thật & TypeORM Migrations
- **Hiện trạng trong code:**
  - `src/app.module.ts` (dòng 46–47, 58) đang đặt thông tin kết nối mặc định cứng (`finguard_admin` / `finguard_secret_pass_2026`) và bật **`synchronize: true`** (rất nguy hiểm trên Production vì TypeORM có thể tự `DROP/ALTER` cột làm mất dữ liệu).
  - `src/modules/rag/rag.service.ts` (`analyzeUploadedFile`) và `src/modules/scam/scam.service.ts` (`scanImage`) hiện **chỉ ghi vào `memoryStore`**, chưa lưu vào `docRepo` / `scamRepo` khi `STORAGE_MODE=postgres`.
  - `src/modules/privacy/privacy.controller.ts` mới đọc `auditLogs` và xóa dữ liệu từ `memoryStore`, **chưa nối `AuditLog` entity và chưa xóa dữ liệu trong PostgreSQL**.
  - `src/modules/finance/finance.service.ts` (dòng 18–19) đang giữ `baseSpentSeed = 7_200_000` và `addedSpentDelta = 0` trong RAM — sai lệch khi restart hoặc chạy nhiều instance.
- **Cần hoàn thiện:**
  - [ ] Tắt `synchronize: false` trên Production; thiết lập bộ **TypeORM Migrations** chuẩn (`data-source.ts`, `migration:generate`, `migration:run`).
  - [ ] Xóa toàn bộ password/credential mặc định trong `app.module.ts`; validate env lúc khởi động bằng `Joi` / `zod` / `class-validator` (`ConfigModule.forRoot({ validate })`).
  - [ ] Hoàn tất persistence cho 100% luồng ghi: `scam.service.ts` (`scanImage`/`scanFile`), `rag.service.ts` (`analyzeUploadedFile`), `privacy` (`AuditLog` repo + `DELETE /privacy/my-data` xóa transaction toàn bộ bảng của `user_id`), `users` (`UserPersona` repo).
  - [ ] Tính burn-rate & tổng chi tiêu tháng trong `finance.service.ts` bằng truy vấn SQL `SUM(amount)` theo `user_id` và tháng hiện tại thay vì biến RAM.
  - [ ] Đánh **Index** cho các cột truy vấn thường xuyên (`user_id`, `created_at`, `scanned_at`, `incident_code`, `transaction_time`) và cấu hình connection pool PostgreSQL.

### 3. Vá Các Lỗ Hổng Bảo Mật Cấp Bách (Security Hardening)
- **Hiện trạng trong code:**
  - `src/main.ts` (dòng 10–14): cấu hình `origin: '*'` kết hợp `credentials: true` — không an toàn trên Production.
  - `src/modules/incidents/incidents.service.ts` (dòng 192–236, `renderPrintableHtml`): nội suy trực tiếp chuỗi người dùng (`report.executive_summary`, `t.event`, `report.victim_info.name`) vào HTML **chưa escape → nguy cơ Stored XSS**.
  - Thiếu hoàn toàn **Rate Limiting**, **HTTP Security Headers (`helmet`)**, và **kiểm tra nội dung tệp tải lên (magic bytes / chống Zip Bomb)**.
  - Swagger `/api/docs` đang mở công khai cho mọi người.
- **Cần hoàn thiện:**
  - [ ] Giới hạn CORS chặt theo biến `CORS_ORIGINS` (whitelist domain Frontend thật).
  - [ ] Bật `helmet` + cấu hình CSP/HSTS; tắt Swagger trên `NODE_ENV=production` (hoặc bảo vệ bằng Basic Auth/VPN nội bộ).
  - [ ] Tích hợp `@nestjs/throttler` (dùng Redis store khi chạy nhiều instance): giới hạn chặt theo IP & `user_id` (ví dụ: 10 req/phút cho `/scam/scan-file` và `/rag/upload-document` để chống tấn công đốt quota Gemini API).
  - [ ] Escape HTML toàn bộ dữ liệu trước khi render template (hoặc bỏ HTML nội suy, sinh PDF trực tiếp qua thư viện chuyên dụng).
  - [ ] Kiểm tra **Magic Bytes** (thư viện `file-type`) thay vì chỉ tin `mimetype`/đuôi file từ client; giới hạn tỷ lệ giải nén chống **Zip Bomb** cho `.docx`/`.xlsx`/`.pptx`; cân nhắc tích hợp quét mã độc (ClamAV) với tệp tải lên.

### 4. Loại Bỏ Fallback Dữ Liệu Giả (Mock) Trên Production
- **Hiện trạng trong code:**
  - `src/modules/ai-bridge/ai-bridge.service.ts` (dòng 262–481): khi AI Engine lỗi/timeout, Backend âm thầm trả về dữ liệu giả cứng (ví dụ `getMockRagResult` trả luôn nội dung *"Hợp đồng vay tiêu dùng hạn mức 30.000.000đ..."* cho bất kỳ file nào người dùng tải lên!).
- **Cần hoàn thiện:**
  - [ ] Chỉ cho phép mock fallback khi `ALLOW_MOCK_FALLBACK=true` ở môi trường dev/demo.
  - [ ] Trên Production, khi AI Engine lỗi hoặc quá tải, trả HTTP `503 Service Unavailable` kèm mã lỗi rõ ràng (`AI_ENGINE_UNAVAILABLE`) hoặc cờ `analysis_mode: 'DEGRADED_HEURISTIC'` để Frontend thông báo trung thực cho người dùng, **tuyệt đối không trả dữ liệu hợp đồng giả**.

---

## P1 — Hoàn Thiện Nghiệp Vụ & Dữ Liệu Thật

### 5. Xuất Hồ Sơ Sự Cố PDF Thật & Lưu Trữ Bằng Chứng An Toàn
- **Hiện trạng trong code:**
  - `src/modules/incidents/incidents.controller.ts` & `incidents.service.ts`: endpoint `GET /incidents/:id/download-pdf` hiện trả về trang HTML in được, và mảng `evidence_files` đang là tên tệp mẫu cứng (`evidence_chat_screenshot_masked.png`, `bank_statement_extract.pdf`).
- **Cần hoàn thiện:**
  - [ ] Sinh tệp **`.pdf` nhị phân thật** (hỗ trợ đầy đủ phông chữ tiếng Việt Unicode) bằng `PDFKit` hoặc `Playwright/Puppeteer` theo chuẩn mẫu Đơn trình báo Công an (đính kèm mã tham chiếu, dòng thời gian, bằng chứng đã che PII).
  - [ ] Cho phép người dùng đính kèm tệp bằng chứng thật (ảnh chụp tin nhắn, biên lai chuyển khoản, sao kê) lưu trên **Object Storage mã hóa (AWS S3 / Cloudflare R2 / MinIO)** với **Pre-signed URL hết hạn ngắn (5–15 phút)** thay vì lưu đường dẫn cục bộ `/exports/...`.
  - [ ] Tạo mã băm toàn vẹn **SHA-256** cho từng tệp bằng chứng lưu kèm hồ sơ sự cố (phục vụ đối chiếu khi trình báo cơ quan chức năng).

### 6. Hoàn Thiện Module Người Dùng (`users/`) & Tài Chính Cá Nhân (`finance/`)
- **Hiện trạng trong code:**
  - `src/modules/users/users.controller.ts` mới chỉ có `GET /users/persona` đọc dữ liệu mẫu.
  - `src/modules/finance/finance.service.ts` mới chỉ có thêm từng giao dịch tay (`POST /finance/transactions`) và luật phát hiện bất thường cơ bản theo khung giờ/số tiền cố định.
- **Cần hoàn thiện:**
  - [ ] Bổ sung `PATCH /users/persona` (cập nhật thu nhập hàng tháng, hạn mức chi an toàn, quỹ dự phòng, khẩu vị rủi ro, nghĩa vụ cố định như tiền nhà/trả góp) lưu vào bảng `user_personas`.
  - [ ] Bổ sung `POST /finance/import-statement`: cho phép người dùng tải file sao kê ngân hàng/ví (`.csv`, `.xlsx`, `.pdf`) để tự động bóc tách giao dịch, phân loại danh mục và tính dòng tiền thật.
  - [ ] Bổ sung CRUD ngân sách theo danh mục, lịch nhắc nghĩa vụ cố định hàng tháng và động cơ phát hiện bất thường theo **baseline cá nhân của chính user** (trung bình & độ lệch chuẩn 30–90 ngày gần nhất thay vì ngưỡng cố định).
  - [ ] Bổ sung phân trang (`page`, `limit`, `cursor`) và bộ lọc ngày/mức rủi ro cho tất cả API danh sách (`/scam/history`, `/rag/documents`, `/finance/transactions`, `/incidents`, `/privacy/audit-logs`).

### 7. Bảo Vệ PII Hai Chiều & Tuân Thủ Luật Bảo Vệ Dữ Liệu Cá Nhân 91/2025/QH15
- **Hiện trạng trong code:**
  - `src/common/middlewares/pii-masking.middleware.ts` hiện chỉ che PII trên JSON body text, chưa che sâu trên mọi cấu trúc lồng nhau hoặc log lỗi; chưa lưu bằng chứng đồng ý xử lý dữ liệu (Consent).
- **Cần hoàn thiện:**
  - [ ] Lưu bảng `user_consents` (phiên bản điều khoản, thời điểm đồng ý, quyền rút lại sự đồng ý theo Luật 91/2025/QH15 hiệu lực 01/01/2026).
  - [ ] Bổ sung API **Xuất toàn bộ dữ liệu cá nhân** (`GET /privacy/export-my-data`) và **Xóa hoàn toàn tài khoản + dữ liệu liên quan** (`DELETE /privacy/my-data`) có ghi nhật ký kiểm toán ẩn danh.
  - [ ] Đảm bảo bộ che PII không bao giờ ghi raw CCCD/STK/SĐT/JWT vào application logs hoặc error tracker (Sentry scrubbers).

---

## P2 — Hiệu Năng, Chịu Tải & Tích Hợp Dữ Liệu Bên Ngoài

### 8. Hàng Đợi Bất Đồng Bộ (Queue), Cache & Chịu Lỗi AI Bridge
- **Hiện trạng trong code:**
  - `src/modules/ai-bridge/ai-bridge.service.ts` gọi đồng bộ `axios`/`fetch` sang AI Engine; nếu file PDF/Excel lớn mất > 30 giây hoặc nhiều user tải cùng lúc sẽ nghẽn HTTP worker và timeout.
  - Chưa có xác thực nội bộ giữa `Backend` và `AI Engine`.
- **Cần hoàn thiện:**
  - [ ] Tích hợp **Redis + BullMQ**: xử lý bất đồng bộ (async job + status polling/SSE/WebSocket) cho tác vụ nặng (phân tích tài liệu lớn, xuất PDF hồ sơ sự cố).
  - [ ] **Redis Cache**: cache kết quả phân tích URL/tin nhắn trùng lặp (hash SHA-256 của nội dung đã chuẩn hóa, TTL 6–24 giờ) để giảm chi phí Gemini API và tăng tốc phản hồi < 50ms.
  - [ ] Áp dụng **Circuit Breaker + Exponential Backoff Retry** (cho lỗi mạng/503) trên `AiBridgeService`.
  - [ ] Bảo vệ toàn bộ endpoint `/api/v1/ai/*` của AI Engine bằng **Internal Service Token (`X-Internal-Api-Key`)** hoặc mạng private/mTLS, không mở AI Engine trực tiếp ra Internet.

### 9. Tích Hợp Nguồn Dữ Liệu Chống Lừa Đảo Trực Tuyến (Live Threat Intel)
- **Hiện trạng trong code:**
  - Việc kiểm tra URL/tài khoản lừa đảo hiện dựa trên rule cục bộ + Knowledge Base tĩnh.
- **Cần hoàn thiện:**
  - [ ] Kết nối API tra cứu thời gian thực (có cache Redis): Google Safe Browsing / PhishTank / OpenPhish / WHOIS domain age, và tích hợp nguồn cảnh báo Việt Nam (ChongLuaDao API, NCSC/NCA nếu được cấp phép đối tác).
  - [ ] Xây dựng cơ chế **Cập nhật định kỳ Knowledge Base** có kiểm duyệt (admin pipeline + version tag) và bật **ChromaDB / pgvector** thật với Embedding model thay cho lexical fallback.

---

## P3 — Quan Sát Hệ Thống (Observability), Kiểm Thử & DevOps

### 10. Logging, Monitoring, Tracing & Error Handling Chuẩn Production
- **Cần hoàn thiện:**
  - [ ] Thêm **Global Exception Filter** chuẩn hóa format lỗi `{ error_code, message, request_id, timestamp }`, tuyệt đối không trả stack trace hoặc lỗi PostgreSQL ra client.
  - [ ] Chuyển `console.log` sang **Structured JSON Logging** (`nestjs-pino` / `winston`) kèm `x-request-id` xuyên suốt từ Frontend → Backend → AI Engine.
  - [ ] Nâng cấp `GET /api/v1/health` bằng `@nestjs/terminus` thành 2 endpoint chuẩn Kubernetes/Cloud: `/health/live` (process sống) và `/health/ready` (kiểm tra ping thật tới PostgreSQL, Redis, AI Engine).
  - [ ] Tích hợp **Sentry** (bắt lỗi runtime có lọc PII), **OpenTelemetry** (tracing độ trễ từng bước) và **Prometheus `/metrics`** (theo dõi tỷ lệ lỗi 4xx/5xx, p95 latency, chi phí/tần suất gọi AI Engine).
  - [ ] Bật `app.enableShutdownHooks()` để đóng kết nối DB/Redis/HTTP gọn gàng (Graceful Shutdown) khi deploy rolling update.

### 11. Kiểm Thử Tự Động, Đóng Gói & Triển Khai (CI/CD)
- **Hiện trạng trong code:**
  - Hiện mới có `backend/test/e2e-smoke.mjs` chạy trên `STORAGE_MODE=memory`; chưa có unit test Jest cho từng service và chưa có E2E test trên PostgreSQL thật.
- **Cần hoàn thiện:**
  - [ ] Viết **Unit Tests (Jest)** đạt coverage ≥ 75% cho `auth`, `pii-sanitizer`, `scam`, `rag`, `finance`, `incidents`.
  - [ ] Viết **Integration / E2E Tests** chạy với **PostgreSQL thật (Testcontainers)** kiểm tra migration, JWT guard, cô lập dữ liệu giữa 2 user và luồng `DELETE /privacy/my-data`.
  - [ ] Viết **Dockerfile multi-stage** tối ưu kích thước (Node Alpine, chạy bằng user non-root `node`, có `HEALTHCHECK`) và cập nhật `docker-compose.prod.yml` (Nginx/Caddy TLS, Postgres, Redis, Backend, AI Engine, Frontend).
  - [ ] Thiết lập **GitHub Actions CI/CD**: tự động chạy `npm ci` → `lint` → `tsc` → `unit & integration tests` → `docker build` → `Trivy security scan` → deploy staging/production.
  - [ ] Thiết lập **Backup PostgreSQL tự động hàng ngày** (mã hóa AES-256, kiểm thử restore định kỳ) và chính sách xoay vòng secret (`JWT_SECRET`, `GEMINI_API_KEY`, DB password) qua Secret Manager (AWS Secrets Manager / GCP Secret Manager / Vault).

---

## Checklist Nghiệm Thu Trước Ngày Go-Live

- [ ] `STORAGE_MODE=postgres`, `synchronize: false`, toàn bộ schema chạy qua Migrations.
- [ ] 100% endpoint nghiệp vụ được bảo vệ bởi `JwtAuthGuard` và lọc dữ liệu chặt theo `user_id`.
- [ ] Rate limiting hoạt động trên tất cả endpoint công khai và endpoint upload/AI.
- [ ] CORS chỉ mở cho domain Production; HTTPS/TLS bắt buộc; Swagger tắt trên Production.
- [ ] Không còn mock fallback giả mạo dữ liệu khi AI Engine gặp sự cố.
- [ ] Hồ sơ sự cố xuất file `.pdf` nhị phân thật, đã vá hoàn toàn nguy cơ XSS.
- [ ] `DELETE /privacy/my-data` xóa triệt để dữ liệu trong PostgreSQL + Object Storage theo Luật 91/2025/QH15.
- [ ] `/health/ready`, structured JSON logs, Sentry alert và backup DB tự động đã kiểm thử thành công trên Staging.
