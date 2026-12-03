import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';

export interface StoredTransaction {
  id: string;
  user_id: string | null;
  amount: number;
  category: string;
  recipient: string;
  description: string | null;
  timestamp: string;
  is_anomaly: boolean;
  anomaly_reason: string | null;
  status: 'PENDING_REVIEW' | 'VERIFIED' | 'REPORTED';
}

export interface StoredUserPersona {
  id: string;
  user_id: string;
  full_name: string;
  masked_phone: string;
  unmasked_phone: string;
  masked_account: string;
  unmasked_account: string;
  monthly_income: number;
  monthly_budget: number;
  safe_spending_limit: number;
  risk_appetite: 'LOW' | 'MODERATE' | 'HIGH';
  risk_label: string;
  emergency_fund: number;
  emergency_fund_months?: number;
  balance: number;
  spending_habits: any[];
  updated_at?: Date;
}

export interface StoredScamScan {
  scan_id: string;
  user_id: string | null;
  input_type: string;
  original_content_masked: string;
  risk_score: number;
  risk_level: 'SAFE' | 'SUSPICIOUS' | 'CRITICAL';
  summary: string;
  psychological_manipulation: any[];
  url_analysis: any | null;
  actionable_checklist: string[];
  rag_references?: string[];
  scanned_at: string;
}

export interface StoredDocument {
  document_id: string;
  user_id: string | null;
  document_name: string;
  doc_type: 'LOAN_CONTRACT' | 'CREDIT_TERMS' | 'INVESTMENT_PROPOSAL' | 'REGULATION_GUIDE';
  risk_rating: 'LOW_RISK' | 'MEDIUM_RISK' | 'HIGH_RISK';
  summary: string;
  hidden_traps: any[];
  suggested_questions: string[];
  raw_text?: string;
  uploaded_at: string;
}

export interface StoredIncident {
  id: string;
  user_id: string | null;
  incident_code: string;
  status: 'DRAFT' | 'READY_FOR_EXPORT' | 'SUBMITTED';
  generated_at: string;
  victim_info: { name: string; masked_phone: string };
  executive_summary: string;
  total_financial_loss: number;
  timeline: { time: string; event: string }[];
  evidence_files: string[];
  attached_scam_ids: string[];
  attached_transaction_ids: string[];
  download_pdf_url: string;
}

export interface StoredAuditLog {
  id: string;
  action: 'LOGIN' | 'SCAN' | 'EXPORT' | 'DATA_DELETE' | 'PII_MASK';
  detail: string;
  ip_address_masked: string;
  created_at: string;
}

export interface StoredUser {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  phone_masked: string;
  created_at: string;
}

/**
 * In-Memory Demo Store được seed sẵn khớp 100% với Mock Specs (FINGUARD_ARCHITECTURE_AND_MOCK.md & FE).
 * Giúp Backend chạy ngay trong 1 giây không phụ thuộc DB ngoài khi dev/demo,
 * đồng thời giữ trạng thái sống (thêm giao dịch, quét scam, tạo báo cáo, xóa dữ liệu).
 */
@Injectable()
export class MemoryStoreService {
  private readonly logger = new Logger(MemoryStoreService.name);

  users: StoredUser[] = [];
  persona!: StoredUserPersona;
  transactions: StoredTransaction[] = [];
  scamScans: StoredScamScan[] = [];
  documents: StoredDocument[] = [];
  incidents: StoredIncident[] = [];
  auditLogs: StoredAuditLog[] = [];

  constructor() {
    this.seedDefaults();
  }

  seedDefaults(): void {
    const defaultUserId = '00000000-0000-4000-8000-000000000001';

    this.users = [
      {
        id: defaultUserId,
        email: 'minhanh@finguard.vn',
        password_hash: '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
        full_name: 'Nguyễn Minh Anh',
        phone_masked: '098****123',
        created_at: '2026-11-01T08:00:00Z',
      },
    ];

    this.persona = {
      id: 'persona_01',
      user_id: defaultUserId,
      full_name: 'Nguyễn Minh Anh',
      masked_phone: '098****123',
      unmasked_phone: '0987 654 123',
      masked_account: '**** **** 4756',
      unmasked_account: '1903 8821 4756',
      monthly_income: 15_000_000,
      monthly_budget: 10_000_000,
      safe_spending_limit: 5_000_000,
      risk_appetite: 'MODERATE',
      risk_label: 'Thận trọng vừa phải',
      emergency_fund: 12_400_000,
      emergency_fund_months: 3,
      balance: 18_500_000,
      spending_habits: [
        { category: 'Thuê nhà & Hóa đơn', amount: 5_300_000, share: 42 },
        { category: 'Ăn uống & Sinh hoạt', amount: 2_850_000, share: 23 },
        { category: 'Chuyển khoản & Khác', amount: 2_599_000, share: 21 },
        { category: 'Mua sắm & Giải trí', amount: 1_751_000, share: 14 },
      ],
    };

    this.transactions = [
      {
        id: 'tx_01',
        user_id: defaultUserId,
        amount: 2_500_000,
        category: 'Chuyển khoản',
        recipient: 'NGUYEN VAN X - MB BANK',
        description: 'Chuyển khoản đêm muộn',
        timestamp: '2026-11-23T02:15:00Z',
        is_anomaly: true,
        anomaly_reason:
          'Giao dịch số tiền lớn phát sinh vào khung giờ 2:15 sáng (lệch hoàn toàn so với lịch sử sinh hoạt của bạn).',
        status: 'PENDING_REVIEW',
      },
      {
        id: 'tx_02',
        user_id: defaultUserId,
        amount: 99_000,
        category: 'Dịch vụ số',
        recipient: 'GLOBAL_DIGITAL_SERVICES_HK',
        description: 'Thanh toán thẻ quốc tế định kỳ',
        timestamp: '2026-11-23T08:30:00Z',
        is_anomaly: true,
        anomaly_reason:
          'Giao dịch lặp lại lần thứ 4 trong tuần với số tiền nhỏ cố định tới dịch vụ nước ngoài (dấu hiệu rò rỉ thông tin thẻ).',
        status: 'PENDING_REVIEW',
      },
      {
        id: 'tx_03',
        user_id: defaultUserId,
        amount: 65_000,
        category: 'Ăn uống',
        recipient: 'Cà phê Highland',
        description: 'Mua đồ uống sáng',
        timestamp: '2026-11-24T09:00:00Z',
        is_anomaly: false,
        anomaly_reason: null,
        status: 'VERIFIED',
      },
    ];

    this.documents = [
      {
        document_id: 'doc_loan_4412',
        user_id: defaultUserId,
        document_name: 'Hop_Dong_Vay_Tieu_Dung_Nhanh.pdf',
        doc_type: 'LOAN_CONTRACT',
        risk_rating: 'HIGH_RISK',
        summary:
          'Hợp đồng vay tiêu dùng hạn mức 30.000.000đ trong 12 tháng. Có nhiều điều khoản bất lợi về lãi suất thả nổi và biểu phí phạt mập mờ.',
        hidden_traps: [
          {
            category: 'Lãi suất ngầm',
            clause_snippet:
              'Lãi suất ưu đãi 0.99%/tháng cho 3 tháng đầu, sau đó áp dụng biểu phí điều chỉnh theo chính sách từng thời kỳ.',
            trap_warning:
              'BẪY LÃI THẢ NỔI: Sau 3 tháng đầu, lãi suất thực tế có thể vọt lên 45% - 60%/năm nhưng không được ghi rõ con số trần.',
            page_ref: 'Trang 3, Điều 4.1',
          },
          {
            category: 'Phí tất toán trước hạn',
            clause_snippet:
              'Bên vay nếu thanh toán trước thời hạn sẽ chịu phí vi phạm hợp đồng tương đương 15% trên dư nợ còn lại.',
            trap_warning:
              'PHÍ PHẠT CAO: Mức phí tất toán 15% cao hơn gấp 3 lần so với mức thông lệ thị trường (thường là 3-5%).',
            page_ref: 'Trang 5, Điều 7.3',
          },
        ],
        suggested_questions: [
          'Tổng số tiền lãi và gốc tôi phải trả sau 12 tháng là bao nhiêu?',
          'Nếu tôi chậm trả 3 ngày thì bị tính phí phạt thế nào?',
          'Hợp đồng này có cho phép bên cho vay gọi điện cho người thân không?',
        ],
        raw_text:
          'Hợp đồng vay tiêu dùng 30.000.000đ trong 12 tháng. Điều 4.1: Lãi suất ưu đãi 0.99%/tháng cho 3 tháng đầu, sau đó áp dụng biểu phí điều chỉnh theo chính sách từng thời kỳ. Điều 7.3: Bên vay nếu thanh toán trước thời hạn sẽ chịu phí vi phạm hợp đồng tương đương 15% trên dư nợ còn lại. Điều 9.2: Bên vay đồng ý cho phép bên cho vay liên hệ người tham chiếu khi chậm nghĩa vụ.',
        uploaded_at: '2026-11-24T09:00:00Z',
      },
    ];

    this.scamScans = [];

    this.incidents = [
      {
        id: 'inc_seed_01',
        user_id: defaultUserId,
        incident_code: 'INC-20261124-998',
        status: 'READY_FOR_EXPORT',
        generated_at: '2026-11-24T10:35:00Z',
        victim_info: {
          name: this.persona.full_name,
          masked_phone: this.persona.masked_phone,
        },
        executive_summary:
          'Vụ việc lừa đảo mạo danh ngân hàng nâng hạn mức thẻ tín dụng. Nạn nhân nhận tin nhắn SMS Brandname giả mạo, truy cập link phishing và bị trừ tiền qua 2 giao dịch trái phép.',
        total_financial_loss: 8_500_000,
        timeline: [
          {
            time: '09:15 - 24/11/2026',
            event: "Nhận SMS Brandname giả mạo báo 'Thẻ tín dụng được duyệt nâng hạn mức 50 triệu'.",
          },
          {
            time: '09:22 - 24/11/2026',
            event: 'Truy cập đường link https://momo-support-upgrade.xyz và nhập thông tin tài khoản.',
          },
          {
            time: '09:25 - 24/11/2026',
            event: 'Tài khoản bị trừ 5.000.000đ tới tài khoản nhận NGUYEN VAN B - STK: 1029 **** 4756.',
          },
          {
            time: '09:28 - 24/11/2026',
            event: 'Tài khoản tiếp tục bị trừ 3.500.000đ.',
          },
        ],
        evidence_files: [
          'evidence_sms_screenshot.png',
          'evidence_phishing_url_whois.json',
          'bank_statement_extract.pdf',
        ],
        attached_scam_ids: [],
        attached_transaction_ids: ['tx_01'],
        download_pdf_url: '/api/v1/incidents/INC-20261124-998/download-pdf',
      },
    ];

    this.auditLogs = [
      {
        id: 'aud_01',
        action: 'PII_MASK',
        detail: 'Tự động che 1 số điện thoại và 1 số tài khoản trước khi gửi AI phân tích',
        ip_address_masked: '14.161.***.42',
        created_at: '24/11/2026 10:32',
      },
      {
        id: 'aud_02',
        action: 'SCAN',
        detail: 'Hoàn tất phân tích XAI tin nhắn giả mạo CSGT (Điểm rủi ro: 92/100)',
        ip_address_masked: '14.161.***.42',
        created_at: '24/11/2026 10:18',
      },
      {
        id: 'aud_03',
        action: 'EXPORT',
        detail: 'Đóng gói hồ sơ sự cố INC-20261124-998 sẵn sàng trình báo',
        ip_address_masked: '14.161.***.42',
        created_at: '24/11/2026 09:50',
      },
      {
        id: 'aud_04',
        action: 'LOGIN',
        detail: 'Đăng nhập phiên bảo mật bằng JWT token',
        ip_address_masked: '14.161.***.42',
        created_at: '24/11/2026 08:12',
      },
    ];

    this.logger.log('Đã khởi tạo dữ liệu seed chuẩn Mock cho FinGuard MemoryStore');
  }

  addAuditLog(
    action: StoredAuditLog['action'],
    detail: string,
    ipMasked = '14.161.***.42',
  ): StoredAuditLog {
    const now = new Date();
    const formatted = now.toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const entry: StoredAuditLog = {
      id: `aud_${randomUUID().slice(0, 8)}`,
      action,
      detail,
      ip_address_masked: ipMasked,
      created_at: formatted,
    };
    this.auditLogs.unshift(entry);
    if (this.auditLogs.length > 50) {
      this.auditLogs.length = 50;
    }
    return entry;
  }

  clearUserData(): { deleted_scans: number; deleted_documents: number; deleted_incidents: number } {
    const counts = {
      deleted_scans: this.scamScans.length,
      deleted_documents: this.documents.length,
      deleted_incidents: this.incidents.length,
    };
    this.scamScans = [];
    this.documents = [];
    this.incidents = [];
    this.addAuditLog(
      'DATA_DELETE',
      `Người dùng yêu cầu xóa toàn bộ dữ liệu lịch sử (${counts.deleted_scans} lượt quét, ${counts.deleted_documents} tài liệu, ${counts.deleted_incidents} hồ sơ sự cố)`,
    );
    return counts;
  }
}
