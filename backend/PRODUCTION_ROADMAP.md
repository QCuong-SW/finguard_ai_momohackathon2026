# FinGuard AI Backend — Các Hạng Mục Cần Hoàn Thiện Để Lên Production

> **Hiện trạng:** Backend (`backend/`) đã chạy thông suốt cho bản **Demo / Hackathon** (`STORAGE_MODE=memory`, đủ 7 nhóm API, xử lý đa định dạng 15MB, kết nối AI Engine + Gemini live, 10 E2E smoke tests).
> **Phạm vi tài liệu:** Chỉ liệt kê các điểm **đang làm dở hoặc thiếu trực tiếp trong mã nguồn `backend/src/` hiện tại** cần xử lý để đưa ứng dụng lên Production gọn, an toàn, đúng phạm vi FinGuard AI.

---

## 1. Bắt Buộc Làm Trước Khi Chạy Thật (Bảo Mật & Lưu Trữ Thật)

### 1.1. Áp JWT Auth & Tách Dữ Liệu Theo Từng Người Dùng
- **Lỗ hổng hiện tại:**
  - `src/modules/auth/auth.service.ts` đã cấp JWT nhưng **chưa có `JwtStrategy` / `JwtAuthGuard`** — toàn bộ API (`/scam`, `/rag`, `/finance`, `/incidents`, `/users`, `/privacy`) hiện đang mở public.
  - Các hàm `findAll()`, `getAuditLogs()`, `deleteMyData()`, `getPersona()` chưa lọc theo `user_id` (mọi người dùng nhìn chung một dữ liệu).
- **Cần làm:**
  - [ ] Tạo `JwtStrategy` + gắn `JwtAuthGuard` toàn cục (chỉ mở `@Public()` cho `/health`, `/auth/login`, `/auth/register`).
  - [ ] Lọc mọi truy vấn đọc/ghi/xóa theo `req.user.sub` (`user_id`), ngăn user này xem hoặc xóa dữ liệu của user khác.
  - [ ] Bắt buộc cấu hình `JWT_SECRET` trong biến môi trường (báo lỗi ngay khi start nếu thiếu).

### 1.2. Hoàn Thiện Lưu Trữ PostgreSQL (`STORAGE_MODE=postgres`)
- **Lỗ hổng hiện tại:**
  - `src/app.module.ts` đang bật `synchronize: true` và để sẵn user/password DB mặc định cứng (`finguard_admin` / `finguard_secret_pass_2026`).
  - `src/modules/scam/scam.service.ts` (`scanImage`) và `src/modules/rag/rag.service.ts` (`analyzeUploadedFile`) **chưa lưu vào PostgreSQL** (mới ghi vào `memoryStore`).
  - `src/modules/privacy/privacy.controller.ts` **chưa nối `AuditLog` repository** và `DELETE /privacy/my-data` mới xóa RAM, chưa xóa trong DB.
  - `src/modules/finance/finance.service.ts` đang dùng biến đếm RAM (`baseSpentSeed`, `addedSpentDelta`) để tính chi tiêu tháng → sai khi restart.
- **Cần làm:**
  - [ ] Tắt `synchronize: false` trên Production và tạo bộ **TypeORM Migrations** chuẩn.
  - [ ] Bỏ credential mặc định trong `app.module.ts`, bắt buộc đọc từ env và fail-fast nếu thiếu.
  - [ ] Nối đầy đủ PostgreSQL repository cho `scamImage`/`scanFile`, `ragUpload`, `users/persona`, `privacy/audit-logs` và xóa đủ các bảng của `user_id` trong `DELETE /privacy/my-data`.
  - [ ] Tính tổng chi tiêu tháng & burn-rate trong `finance.service.ts` trực tiếp bằng query SQL từ bảng `transactions`.
  - [ ] Đánh index cơ bản cho `user_id` và cột thời gian (`created_at`, `scanned_at`, `transaction_time`).

### 1.3. Khóa Chặt Bảo Mật API & Tắt Mock Giả
- **Lỗ hổng hiện tại:**
  - `src/main.ts` đang mở `origin: '*'` kèm `credentials: true` và mở công khai Swagger `/api/docs`.
  - Chưa có rate-limit cho các endpoint upload 15MB gọi Gemini API (dễ bị spam đốt quota).
  - `src/modules/incidents/incidents.service.ts` (`renderPrintableHtml`) chèn trực tiếp chuỗi người dùng vào HTML chưa escape (nguy cơ XSS).
  - `src/modules/ai-bridge/ai-bridge.service.ts` khi AI Engine lỗi sẽ âm thầm trả về mock hợp đồng 30 triệu mẫu thay vì báo lỗi.
- **Cần làm:**
  - [ ] Giới hạn CORS theo danh sách domain trong `CORS_ORIGINS`; bật `helmet`; tắt Swagger khi `NODE_ENV=production`.
  - [ ] Thêm `@nestjs/throttler` giới hạn tần suất gọi API (đặc biệt các route gọi AI và upload tệp).
  - [ ] Kiểm tra định dạng tệp thật bằng **magic bytes** (không chỉ tin đuôi file/MIME từ client) và giới hạn kích thước giải nén file Office (`.docx`/`.xlsx`/`.pptx`).
  - [ ] Escape HTML (hoặc sinh PDF trực tiếp) trong `incidents.service.ts` để triệt tiêu XSS.
  - [ ] Trên Production, bỏ trả mock giả trong `ai-bridge.service.ts` — trả mã lỗi `503` rõ ràng khi AI Engine không phản hồi.
  - [ ] Bảo vệ kết nối nội bộ `Backend → AI Engine` bằng header `X-Internal-Api-Key`.

---

## 2. Hoàn Thiện Các Tính Năng Backend Đang Làm Dở (Trong Phạm Vi App)

- [ ] **Xuất file PDF thật cho Hồ sơ sự cố (`GET /incidents/:id/download-pdf`):** Sinh file `.pdf` nhị phân hỗ trợ tiếng Việt (dùng `pdfkit` tạo trực tiếp trên RAM và stream về trình duyệt — giữ nguyên nguyên tắc không lưu file người dùng lên đĩa/cloud) thay vì trả HTML in được.
- [ ] **Cập nhật hồ sơ tài chính cá nhân (`PATCH /users/persona`):** Cho phép user tự sửa thu nhập tháng, hạn mức chi an toàn, quỹ dự phòng, khẩu vị rủi ro và lưu vào bảng `user_personas`.
- [ ] **Nhập sao kê giao dịch thật (`POST /finance/import-statement`):** Cho phép user tải tệp sao kê `.csv`/`.xlsx` để lưu giao dịch thật vào bảng `transactions` thay vì chỉ nhập tay hoặc xem dữ liệu mẫu.
- [ ] **Phân trang cho các API danh sách:** Thêm `page` & `limit` cho `/scam/history`, `/rag/documents`, `/finance/transactions`, `/incidents`, `/privacy/audit-logs`.

---

## 3. Tối Thiểu Cần Có Để Vận Hành Ổn Định (Lean Ops)

- [ ] **Global Exception Filter:** Chuẩn hóa JSON lỗi trả về client, không lộ stack trace hoặc thông báo lỗi SQL.
- [ ] **Health Check thật (`GET /api/v1/health`):** Kiểm tra ping thật tới PostgreSQL và AI Engine (thay vì luôn trả `ok` tĩnh).
- [ ] **Logging an toàn & Graceful Shutdown:** Không in raw PII/token ra log; bật `app.enableShutdownHooks()` để đóng kết nối DB sạch khi restart/deploy.
- [ ] **Kiểm thử & Đóng gói gọn:** Chạy bộ E2E test trên `STORAGE_MODE=postgres`, bổ sung `Dockerfile` chạy non-root và lịch backup PostgreSQL định kỳ.

---

## 4. Ngoài Phạm Vi Hiện Tại (Out of Scope — Không Cần Làm Lúc Này)

Các hạng mục dưới đây **cố ý không đưa vào lộ trình** để tránh over-engineering:
- Lưu trữ tệp người dùng trên S3/R2/MinIO *(đi ngược định hướng xử lý tệp stateless trên RAM, không lưu file nhạy cảm)*.
- Hàng đợi bất đồng bộ phức tạp (BullMQ + Redis + WebSocket) *(tốc độ xử lý hiện tại 2–4 giây/tệp với Flash Lite chưa cần tách worker)*.
- Hệ thống giám sát doanh nghiệp lớn (Kubernetes, OpenTelemetry, Prometheus, ClamAV daemon, Vault/mTLS).
- Tích hợp đối tác bên ngoài yêu cầu ký kết pháp lý (Open Banking trực tiếp, API nội bộ NCSC/NCA) hoặc luồng xác thực email/SMS OTP riêng.
- Mở rộng thêm module nghiệp vụ mới chưa có trên UI (quản lý nhiều hũ ngân sách, nhắc lịch hóa đơn tự động, cổng export dữ liệu GDPR phức tạp).

---

## Checklist Nhanh Trước Khi Go-Live

- [ ] `STORAGE_MODE=postgres`, `synchronize: false`, đã chạy Migrations sạch.
- [ ] Có `JwtAuthGuard` và toàn bộ dữ liệu tách riêng theo `user_id`.
- [ ] Đã bật CORS whitelist, `helmet`, rate-limit, kiểm tra magic-bytes và tắt Swagger trên prod.
- [ ] Đã tắt mock fallback trong `ai-bridge.service.ts` và gắn `X-Internal-Api-Key` sang AI Engine.
- [ ] `GET /incidents/:id/download-pdf` xuất file `.pdf` thật, không còn lỗi XSS.
- [ ] `PATCH /users/persona` và `DELETE /privacy/my-data` thao tác thật trên PostgreSQL.
- [ ] `GET /api/v1/health` kiểm tra thật kết nối DB & AI Engine; E2E test pass trên Postgres.
