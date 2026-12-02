# FinGuard AI – Frontend (Thành viên 1)

Giao diện web/mobile responsive cho **FinGuard AI – Your Intelligent Financial Guardian** (MoMo Hackathon 2026), xây dựng bằng **Next.js 14 (App Router)**, **React 18**, **TypeScript** và **Tailwind CSS**.

## Các phân hệ đã triển khai

1. **Tổng quan (Overview)**: Chỉ số an toàn tài chính (Gauge 85/100), tác vụ nhanh, Radar cảnh báo biến động mới nhất, thanh tốc độ tiêu ngân sách (Burn-rate) và trợ lý hỏi đáp cá nhân hóa.
2. **AI Scam Intelligence (`src/components/scam/`)**:
   - `GaugeMeter.tsx`: Thang đo điểm rủi ro 0–100 (An toàn / Đáng ngờ / Nguy hiểm cao).
   - `HighlightedText.tsx`: Đánh dấu trực tiếp cụm từ thao túng tâm lý ngay trên nội dung tin nhắn gốc kèm thẻ giải thích XAI.
   - `UrlInspector.tsx`: Phân tích tên miền phishing, tuổi tên miền và checklist hành động bảo vệ.
   - `ScamScannerView.tsx`: Hỗ trợ 3 chế độ nhập (Dán tin nhắn, Kiểm tra URL, Ảnh chụp chat OCR kéo thả) và chuyển trực tiếp sang Hồ sơ sự cố.
3. **Financial Risk & User Persona (`src/components/finance/`)**:
   - `BurnRateBar.tsx`: So sánh tiến độ tiêu ngân sách với tiến độ ngày trong tháng.
   - `TransactionChart.tsx`: Biểu đồ phân bổ chi tiêu theo nhóm gắn với hồ sơ User Persona.
   - `AnomalyCard.tsx`: Xác nhận chính chủ, báo cáo gian lận hoặc khóa thẻ khẩn cấp.
   - `FinanceRadarView.tsx`: Thêm giao dịch mới, xem số dư khả dụng và sổ nhật ký giao dịch.
4. **RAG Document & Knowledge (`src/components/rag/`)**:
   - `DocumentViewer.tsx`: Tóm tắt và phân loại rủi ro tài liệu.
   - `TrapAlertList.tsx`: Bóc tách "bẫy chữ nhỏ" (lãi suất thả nổi, phí tất toán trước hạn) kèm trích đoạn điều khoản gốc.
   - `DocChatBox.tsx`: Khung chat Q&A tương tác với tài liệu kèm trích dẫn căn cứ (số trang, điều khoản).
   - `RagStudioView.tsx`: Tải hợp đồng PDF/Word/ảnh và kho tài liệu quy định mẫu (NCSC, hợp đồng vay, thẻ tín dụng).
5. **Intelligent Assistant & Incident Builder (`src/components/assistant/`)**:
   - `DecisionAdvisorCard.tsx`: Tư vấn quyết định chi tiêu / đầu tư / vay vốn theo ngân sách, nghĩa vụ cố định và quỹ dự phòng.
   - `IncidentReportModal.tsx`: Liên kết tín hiệu kép (Scam + Biến động tiền), dựng dòng thời gian sự việc, hỗ trợ xuất PDF / In đơn trình báo (`@media print`) và tải JSON.
6. **Privacy & Security (`src/components/privacy/`)**:
   - `PrivacySecurityView.tsx`: Che số dư/thông tin nhạy cảm toàn cục (`**** 4756`), kiểm thử trực tiếp bộ lọc PII Sanitizer, chuyển đổi nhanh giữa Mock và Live Backend API, nhật ký Audit Logs và chức năng xóa toàn bộ dữ liệu cá nhân.

## Chạy cục bộ

```bash
cd frontend
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`.

### Chuyển giữa Mock Data và Backend thật
- Mặc định chạy với bộ hợp đồng Mock JSON trong `src/services/mockData/` (`NEXT_PUBLIC_USE_MOCK=true`).
- Có thể bật/tắt trực tiếp ngay trên thanh bên trái hoặc trong mục **Quyền riêng tư & Bảo mật** để nối thẳng tới Backend API (`NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1`).
