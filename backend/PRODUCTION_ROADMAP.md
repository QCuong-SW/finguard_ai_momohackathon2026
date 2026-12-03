# FinGuard AI Backend — Trạng Thái Hoàn Thiện Production

> **Trạng thái hiện tại:** Đã hoàn tất **Stage 0 → Stage 5** (Full Production Backend + Hardened Docker + AWS Deployment Stack).

---

## 1. Bảo Mật & Lưu Trữ Thật

### 1.1. Áp JWT Auth & Tách Dữ Liệu Theo Từng Người Dùng
- [x] Tạo `JwtStrategy` + gắn `JwtAuthGuard` toàn cục (`APP_GUARD`), chỉ mở `@Public()` cho `/health`, `/auth/login`, `/auth/register`, `/auth/demo`, `/rag/supported-formats`.
- [x] Lọc toàn bộ truy vấn đọc/ghi/xóa theo `req.user.sub` (`user_id`), chống IDOR trên `scam`, `rag`, `finance`, `incidents`, `users`, `privacy`.
- [x] Bắt buộc `JWT_SECRET` đủ mạnh (≥ 32 ký tự) khi `NODE_ENV=production` (fail-fast khi khởi động).
- [x] Bổ sung `GET /api/v1/auth/me` & `POST /api/v1/auth/demo` và nối `AuthModal` trên Frontend.

### 1.2. Hoàn Thiện Lưu Trữ PostgreSQL (`STORAGE_MODE=postgres`)
- [x] Tắt `synchronize: false` trên Production và tạo `src/database/data-source.ts` + Migration `InitFinGuardSchema1764700000000` (7 bảng + 5 index theo `user_id` & thời gian).
- [x] Xóa credential DB mặc định trên Production, hỗ trợ `POSTGRES_SSL=true` cho AWS RDS PostgreSQL 17.
- [x] Nối đủ PostgreSQL repository cho `scamImage`/`scanFile`, `ragUpload`, `users/persona`, `privacy/audit-logs` và xóa transaction toàn bộ bảng của `user_id` trong `DELETE /privacy/my-data`.
- [x] Tính tổng chi tiêu tháng & burn-rate bằng query SQL `SUM(amount)` (bỏ biến đếm RAM).

### 1.3. Khóa Chặt Bảo Mật API & Tắt Mock Giả
- [x] Giới hạn CORS theo `CORS_ORIGINS`, bật `helmet()`, tắt Swagger khi `NODE_ENV=production`, bật `app.enableShutdownHooks()`.
- [x] Tích hợp `@nestjs/throttler` giới hạn chung + giới hạn riêng cho `/auth/login` và các route upload AI.
- [x] Kiểm tra **magic bytes** tệp tải lên (`file-validator.util.ts`) + chặn Zip Bomb (50MB / 500 entries) ở `ai_engine/core/file_extractor.py`.
- [x] Escape HTML chống XSS trong `incidents.service.ts`.
- [x] Khóa mock fallback giả trong `ai-bridge.service.ts` khi `ALLOW_MOCK_FALLBACK=false` (trả `503` rõ ràng trên Production).
- [x] Bảo vệ kết nối nội bộ `Backend ↔ AI Engine` bằng header `X-Internal-Api-Key`.

---

## 2. Tính Năng Backend Đã Hoàn Thiện
- [x] **Xuất file PDF nhị phân tiếng Việt thật** (`GET /incidents/:id/download-pdf`) bằng `pdfkit` + `dejavu-fonts-ttf` trên RAM & nối nút tải trên Frontend (`IncidentReportModal.tsx`).
- [x] **Cập nhật hồ sơ tài chính cá nhân (`PATCH /users/persona`)**.
- [x] **Nhập sao kê giao dịch thật (`POST /finance/import-statement`)** định dạng `.csv`/`.tsv`.
- [x] **Phân trang (`page`, `limit`)** cho toàn bộ API danh sách.

---

## 3. Vận Hành & Triển Khai AWS
- [x] **Global Exception Filter** (`all-exceptions.filter.ts`) ẩn stack trace/lỗi SQL khỏi client.
- [x] **Health Check thật (`GET /api/v1/health`)** kiểm tra ping tới PostgreSQL & AI Engine.
- [x] **Unit & E2E Production Test Suites** (`npm run test:unit` 4/4 + `npm run test:e2e` 11/11).
- [x] **Hardened Dockerfiles** (multi-stage, non-root, `HEALTHCHECK`, auto-migration) + `docker-compose.prod.yml` + `deploy/aws/Caddyfile` + `.env.production.example` + `.github/workflows/deploy-aws.yml` + [AWS_DEPLOYMENT_GUIDE.md](../docs/AWS_DEPLOYMENT_GUIDE.md).
