import axios from 'axios';
import mockScam from './mockData/mockScam.json';
import mockFinance from './mockData/mockFinance.json';
import mockRag from './mockData/mockRag.json';
import mockAdvisor from './mockData/mockAdvisor.json';
import mockIncident from './mockData/mockIncident.json';
import mockLibrary from './mockData/mockLibrary.json';
import type {
  AdvisorDecisionPayload,
  AdvisorDecisionResult,
  FinancialHealthData,
  IncidentReport,
  KnowledgeDocItem,
  RagDocumentResult,
  ScamScanResult,
  TransactionItem,
  UserPersona,
  AuditLogItem,
} from '@/types/finguard';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

let runtimeUseMock = process.env.NEXT_PUBLIC_USE_MOCK === 'true';

export function getUseMockMode(): boolean {
  return runtimeUseMock;
}

export function setUseMockMode(enabled: boolean): void {
  runtimeUseMock = enabled;
}

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = window.localStorage.getItem('finguard_jwt');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

function buildDynamicMockScam(
  type: 'TEXT' | 'IMAGE' | 'URL',
  content: string
): ScamScanResult {
  const lower = content.toLowerCase();

  // Safe message scenario
  if (
    lower.includes('cảm ơn') &&
    lower.includes('không yêu cầu cung cấp otp')
  ) {
    return {
      scan_id: `scam_scan_${Math.floor(10000 + Math.random() * 89999)}`,
      risk_score: 12,
      risk_level: 'SAFE',
      summary:
        'Nội dung mang cấu trúc thông báo giao dịch thông thường, không chứa đường dẫn đáng ngờ hay yếu tố thúc ép chuyển tiền.',
      psychological_manipulation: [],
      url_analysis: null,
      actionable_checklist: [
        'Tin nhắn không yêu cầu mã OTP, mật khẩu hay cài đặt ứng dụng lạ.',
        'Bạn vẫn nên đối chiếu số tiền trực tiếp trong lịch sử ứng dụng MoMo hoặc ngân hàng.',
      ],
      original_content: content,
      input_type: type,
      scanned_at: new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  }

  // Phishing URL scenario (MoMo/Bank upgrade)
  if (
    type === 'URL' ||
    lower.includes('momo-support') ||
    lower.includes('nâng hạn mức') ||
    lower.includes('.xyz')
  ) {
    const urlMatch = content.match(/https?:\/\/[^\s]+/i);
    const detectedUrl =
      urlMatch?.[0] || 'https://momo-support-upgrade.xyz/xac-thuc-han-muc-50tr';
    return {
      scan_id: `scam_scan_${Math.floor(10000 + Math.random() * 89999)}`,
      risk_score: 88,
      risk_level: 'CRITICAL',
      summary:
        'Phát hiện đường dẫn giả mạo thương hiệu ví điện tử/ngân hàng nhằm đánh cắp thông tin đăng nhập và mã OTP.',
      psychological_manipulation: [
        {
          tactic: 'Brand Spoofing (Giả mạo thương hiệu tài chính)',
          evidence: detectedUrl,
          explanation:
            'Tên miền chứa từ khóa thương hiệu kết hợp đuôi .xyz giá rẻ để đánh lừa người dùng tin là trang hỗ trợ chính thức.',
        },
        {
          tactic: 'Baiting with High Reward (Mồi nhử hạn mức lớn)',
          evidence: 'xac-thuc-han-muc-50tr',
          explanation:
            'Đánh vào nhu cầu nâng hạn mức nhanh không cần thẩm định để dụ người dùng nhập mật khẩu và OTP.',
        },
      ],
      url_analysis: {
        url: detectedUrl,
        is_phishing: true,
        domain_age_days: 2,
        warning:
          'Tên miền đuôi .xyz mới đăng ký 2 ngày trước, chứng chỉ SSL miễn phí và không thuộc hệ thống tên miền chính thức momo.vn.',
      },
      actionable_checklist: [
        'Đóng ngay đường dẫn, không điền số điện thoại, mật khẩu hoặc mã OTP.',
        'Kiểm tra thông báo nâng hạn mức trực tiếp bên trong ứng dụng chính thức.',
        'Nếu đã lỡ nhập thông tin, đổi mật khẩu ngay và tạo hồ sơ sự cố trong mục Cố vấn & Sự cố.',
      ],
      original_content: content,
      input_type: type,
      scanned_at: new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  }

  // Default canonical CSGT mock from FINGUARD_ARCHITECTURE_AND_MOCK.md
  return {
    ...(mockScam as ScamScanResult),
    original_content: content,
    input_type: type,
    scanned_at: new Date().toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
}

function buildDynamicMockAdvisor(
  payload: AdvisorDecisionPayload
): AdvisorDecisionResult {
  if (payload.amount <= 1000000 && payload.proposed_action === 'SPENDING') {
    return {
      advice_id: `adv_${Math.floor(1000 + Math.random() * 8999)}`,
      recommendation: 'PROCEED',
      headline:
        'Khoản chi nằm trong ngưỡng an toàn của ngân sách tháng này.',
      personalized_analysis: {
        current_budget_status: `Ngân sách Mua sắm còn lại 1.200.000đ. Khoản chi ${payload.amount.toLocaleString(
          'vi-VN'
        )}đ vẫn giữ mức tiêu trong giới hạn cho phép.`,
        upcoming_obligations:
          'Các nghĩa vụ cố định ngày 28 (tiền nhà 4.500.000đ và điện nước 800.000đ) vẫn được bảo đảm đầy đủ.',
        emergency_fund_impact:
          'Quỹ dự phòng khẩn cấp giữ nguyên ở mức 12.400.000đ, không bị ảnh hưởng.',
      },
      action_options: [
        {
          option: 'Tiến hành thanh toán bằng số dư khả dụng',
          description:
            'Ưu tiên thanh toán một lần thay vì trả góp để không phát sinh phí chuyển đổi.',
        },
        {
          option: 'Ghi nhận tự động vào danh mục chi tiêu',
          description:
            'Cập nhật ngay vào thanh tốc độ tiêu ngân sách (burn-rate) tháng này.',
        },
      ],
    };
  }

  if (payload.amount >= 10000000 || payload.proposed_action === 'BORROWING') {
    return {
      advice_id: `adv_${Math.floor(1000 + Math.random() * 8999)}`,
      recommendation: 'STRONGLY_DISCOURAGED',
      headline:
        'Khoản cam kết này vượt quá ngưỡng an toàn tài chính cá nhân của bạn.',
      personalized_analysis: {
        current_budget_status: `Giá trị ${payload.amount.toLocaleString(
          'vi-VN'
        )}đ cao hơn ngưỡng chi an toàn 5.000.000đ/khoản theo hồ sơ Thận trọng vừa phải.`,
        upcoming_obligations:
          'Nếu cộng thêm tiền thuê nhà và hóa đơn cố định (5.300.000đ), tỷ lệ nghĩa vụ nợ trên thu nhập sẽ vượt 62%.',
        emergency_fund_impact:
          'Có nguy cơ chạm vào toàn bộ quỹ dự phòng khẩn cấp nếu phát sinh chi phí y tế hoặc biến động thu nhập.',
      },
      action_options: [
        {
          option: 'Kiểm tra kỹ hợp đồng bằng RAG Studio trước khi ký',
          description:
            'Rà soát lãi suất thả nổi và phí tất toán trước hạn để tránh chi phí ẩn.',
        },
        {
          option: 'Giảm quy mô xuống tối đa 30% thu nhập hàng tháng',
          description:
            'Chia mục tiêu tích lũy trong 3–4 tháng thay vì vay tiêu dùng lãi cao.',
        },
      ],
    };
  }

  return mockAdvisor as AdvisorDecisionResult;
}

export const apiService = {
  getPersona(): UserPersona {
    return mockLibrary.user_persona as UserPersona;
  },

  getKnowledgeLibrary(): KnowledgeDocItem[] {
    return mockLibrary.knowledge_library as KnowledgeDocItem[];
  },

  getScamPresets() {
    return mockLibrary.scam_presets;
  },

  getAuditLogs(): AuditLogItem[] {
    return mockLibrary.audit_logs as AuditLogItem[];
  },

  // 1. Phân hệ Scam
  async scanContent(
    type: 'TEXT' | 'IMAGE' | 'URL',
    content: string,
    context?: string
  ): Promise<ScamScanResult> {
    if (runtimeUseMock) {
      await new Promise((res) => setTimeout(res, 650));
      return buildDynamicMockScam(type, content);
    }
    const response = await apiClient.post('/scam/scan', {
      type,
      content,
      context,
    });
    return {
      ...response.data,
      original_content: content,
      input_type: type,
    };
  },

  async scanImage(file: File, context?: string): Promise<ScamScanResult> {
    if (runtimeUseMock) {
      await new Promise((res) => setTimeout(res, 650));
      return buildDynamicMockScam('IMAGE', `Ảnh chụp màn hình: ${file.name}`);
    }
    const formData = new FormData();
    formData.append('file', file);
    if (context) {
      formData.append('context', context);
    }
    const response = await apiClient.post('/scam/scan-image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 45000,
    });
    return response.data;
  },

  async fetchScanHistory(): Promise<ScamScanResult[]> {
    if (runtimeUseMock) return [];
    const response = await apiClient.get('/scam/history', {
      params: { page: 1, limit: 10 },
    });
    const rows = Array.isArray(response.data) ? response.data : [];
    return rows.map((r: any) => ({
      scan_id: r.scan_id || r.id,
      risk_score: Number(r.risk_score ?? 0),
      risk_level: r.risk_level || 'SAFE',
      summary: r.summary || '',
      psychological_manipulation: Array.isArray(r.psychological_manipulation)
        ? r.psychological_manipulation
        : Array.isArray(r.manipulation_tactics)
        ? r.manipulation_tactics
        : [],
      url_analysis: r.url_analysis || null,
      actionable_checklist: Array.isArray(r.actionable_checklist)
        ? r.actionable_checklist
        : [],
      original_content: r.original_content || r.original_content_masked || '',
      input_type: r.input_type || 'TEXT',
      scanned_at: r.scanned_at
        ? new Date(r.scanned_at).toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
          })
        : undefined,
    }));
  },

  // 2. Phân hệ Tài chính & Anomaly
  async getFinancialHealth(userId?: string): Promise<FinancialHealthData> {
    if (runtimeUseMock) {
      await new Promise((res) => setTimeout(res, 350));
      return mockFinance as FinancialHealthData;
    }
    const response = await apiClient.get('/finance/anomalies', {
      params: userId ? { user_id: userId } : undefined,
    });
    return response.data;
  },

  async addTransaction(tx: {
    amount: number;
    category: string;
    recipient: string;
    description?: string;
  }): Promise<TransactionItem> {
    if (runtimeUseMock) {
      await new Promise((res) => setTimeout(res, 350));
      const isNight = new Date().getHours() < 5;
      const isAnomaly = tx.amount >= 5000000 || isNight;
      return {
        id: `tx_${Date.now().toString().slice(-4)}`,
        amount: tx.amount,
        category: tx.category,
        recipient: tx.recipient,
        timestamp: new Date().toISOString(),
        is_anomaly: isAnomaly,
        anomaly_reason: isAnomaly
          ? 'Số tiền vượt ngưỡng an toàn 5.000.000đ/giao dịch của hồ sơ cá nhân.'
          : null,
        status: isAnomaly ? 'PENDING_REVIEW' : 'VERIFIED',
      };
    }
    const response = await apiClient.post('/finance/transactions', tx);
    return response.data;
  },

  async importStatement(file: File): Promise<{
    imported_count: number;
    anomaly_count: number;
    transactions: TransactionItem[];
  }> {
    if (runtimeUseMock) {
      await new Promise((res) => setTimeout(res, 500));
      return { imported_count: 0, anomaly_count: 0, transactions: [] };
    }
    const formData = new FormData();
    formData.append('file', file);
    const response = await apiClient.post('/finance/import-statement', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 30000,
    });
    return response.data;
  },

  // 3. Phân hệ RAG Bóc tách tài liệu
  async analyzeDocument(
    docName: string,
    text?: string
  ): Promise<RagDocumentResult> {
    if (runtimeUseMock) {
      await new Promise((res) => setTimeout(res, 850));
      const matched = mockLibrary.knowledge_library.find(
        (d) =>
          d.sample_result.document_name.toLowerCase() ===
            docName.toLowerCase() || d.id === docName
      );
      if (matched) {
        return matched.sample_result as RagDocumentResult;
      }
      return {
        ...(mockRag as RagDocumentResult),
        document_name: docName || mockRag.document_name,
      };
    }
    const response = await apiClient.post('/rag/analyze-document', {
      doc_name: docName,
      text,
    });
    return response.data;
  },

  async uploadDocument(file: File): Promise<RagDocumentResult> {
    if (runtimeUseMock) {
      await new Promise((res) => setTimeout(res, 850));
      return {
        ...(mockRag as RagDocumentResult),
        document_name: file.name,
      };
    }
    const formData = new FormData();
    formData.append('file', file);
    const response = await apiClient.post('/rag/upload-document', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    });
    return response.data;
  },

  async askDocumentQuestion(
    doc: RagDocumentResult,
    question: string
  ): Promise<{
    answer: string;
    citations: { source: string; page: string; excerpt: string }[];
  }> {
    if (!runtimeUseMock) {
      const response = await apiClient.post('/rag/chat', {
        doc_name: doc.document_name,
        document_id: doc.document_id,
        question,
      });
      return response.data;
    }

    await new Promise((res) => setTimeout(res, 550));
    const q = question.toLowerCase();

    if (q.includes('lãi') || q.includes('tổng số tiền') || q.includes('12 tháng')) {
      return {
        answer:
          '3 tháng đầu áp dụng mức ưu đãi 0,99%/tháng (~891.000đ tiền lãi). Từ tháng thứ 4 đến tháng 12, hợp đồng dùng lãi suất thả nổi không quy định trần (ước tính thực tế 45%–60%/năm). Tổng tiền phải trả cho khoản vay 30.000.000đ có thể lên tới 41.200.000đ – 44.800.000đ, cao hơn rất nhiều so với quảng cáo ban đầu.',
        citations: [
          {
            source: doc.document_name,
            page: 'Trang 3, Điều 4.1',
            excerpt:
              'Lãi suất ưu đãi 0.99%/tháng cho 3 tháng đầu, sau đó áp dụng biểu phí điều chỉnh theo chính sách từng thời kỳ.',
          },
        ],
      };
    }

    if (q.includes('chậm trả') || q.includes('phạt') || q.includes('tất toán')) {
      return {
        answer:
          'Nếu chậm thanh toán quá 3 ngày, dư nợ quá hạn chịu lãi phạt 150% lãi suất trong hạn kèm phí nhắc nợ cố định. Ngoài ra, nếu bạn muốn trả hết nợ sớm để thoát lãi cao, điều khoản phạt tất toán trước hạn lên tới 15% trên dư nợ còn lại.',
        citations: [
          {
            source: doc.document_name,
            page: 'Trang 5, Điều 7.3',
            excerpt:
              'Bên vay nếu thanh toán trước thời hạn sẽ chịu phí vi phạm hợp đồng tương đương 15% trên dư nợ còn lại.',
          },
        ],
      };
    }

    if (q.includes('người thân') || q.includes('gọi điện') || q.includes('otp')) {
      return {
        answer:
          'Theo Thông tư 18/2019/TT-NHNN và cẩm nang NCSC, tổ chức tín dụng không được phép đe dọa hoặc gọi điện làm phiền người thân không có nghĩa vụ bảo lãnh. Tuy nhiên, trong mục chấp thuận dữ liệu của hợp đồng vay nhanh thường ẩn điều khoản chia sẻ danh bạ tham chiếu — bạn nên yêu cầu gạch bỏ trước khi ký.',
        citations: [
          {
            source: doc.document_name,
            page: 'Trang 6, Điều 9.2',
            excerpt:
              'Bên vay đồng ý cho phép bên cho vay liên hệ người tham chiếu để xác minh tình trạng cư trú khi chậm nghĩa vụ.',
          },
        ],
      };
    }

    return {
      answer: `Dựa trên nội dung bóc tách từ "${doc.document_name}", hệ thống ghi nhận ${doc.hidden_traps.length} điều khoản cần đặc biệt lưu ý về chi phí và nghĩa vụ pháp lý. Bạn nên yêu cầu bên phát hành cung cấp bảng minh họa dòng tiền cố định bằng văn bản trước khi xác nhận.`,
      citations: doc.hidden_traps.slice(0, 1).map((t) => ({
        source: doc.document_name,
        page: t.page_ref || 'Trang 2, Điều khoản chung',
        excerpt: t.clause_snippet,
      })),
    };
  },

  // 4. Phân hệ Cố vấn Quyết định & Chi tiêu
  async getAdvisorDecision(
    payload: AdvisorDecisionPayload
  ): Promise<AdvisorDecisionResult> {
    if (runtimeUseMock) {
      await new Promise((res) => setTimeout(res, 600));
      return buildDynamicMockAdvisor(payload);
    }
    const response = await apiClient.post('/finance/advisor/decision', payload);
    return response.data;
  },

  // 5. Phân hệ Tạo Hồ sơ Sự cố
  async createIncidentReport(payload: {
    summary?: string;
    total_loss?: number;
    attached_scam_id?: string | null;
    attached_tx_ids?: string[];
  }): Promise<IncidentReport> {
    if (runtimeUseMock) {
      await new Promise((res) => setTimeout(res, 750));
      const base = mockIncident as IncidentReport;
      return {
        ...base,
        incident_code: `INC-${new Date()
          .toISOString()
          .slice(0, 10)
          .replace(/-/g, '')}-${Math.floor(100 + Math.random() * 899)}`,
        generated_at: new Date().toISOString(),
        total_financial_loss: payload.total_loss ?? base.total_financial_loss,
        executive_summary: payload.summary?.trim() || base.executive_summary,
      };
    }
    const response = await apiClient.post('/incidents/create-report', payload);
    return response.data;
  },

  async downloadIncidentPdf(incidentCode: string): Promise<Blob> {
    const response = await apiClient.get(
      `/incidents/${encodeURIComponent(incidentCode)}/download-pdf`,
      { responseType: 'blob', timeout: 30000 }
    );
    return response.data as Blob;
  },

  async updateTransactionStatus(
    txId: string,
    status: 'PENDING_REVIEW' | 'VERIFIED' | 'REPORTED'
  ): Promise<void> {
    if (runtimeUseMock) return;
    await apiClient.patch(`/finance/transactions/${txId}/status`, { status });
  },

  async fetchAuditLogs(): Promise<AuditLogItem[]> {
    if (runtimeUseMock) {
      return mockLibrary.audit_logs as AuditLogItem[];
    }
    const response = await apiClient.get('/privacy/audit-logs');
    return response.data;
  },

  async wipeMyData(): Promise<void> {
    if (runtimeUseMock) return;
    await apiClient.delete('/privacy/my-data');
  },

  // 6. Xác thực tài khoản & Hồ sơ cá nhân (JWT Auth)
  async login(email: string, password: string): Promise<{ user: { id: string; email: string; full_name: string }; token: string }> {
    const res = await apiClient.post('/auth/login', { email, password });
    if (typeof window !== 'undefined' && res.data?.token) {
      window.localStorage.setItem('finguard_jwt', res.data.token);
    }
    return res.data;
  },

  async register(payload: {
    email: string;
    password: string;
    full_name?: string;
    monthly_income?: number;
    safe_spending_limit?: number;
  }): Promise<{ user: { id: string; email: string; full_name: string }; token: string }> {
    const res = await apiClient.post('/auth/register', payload);
    if (typeof window !== 'undefined' && res.data?.token) {
      window.localStorage.setItem('finguard_jwt', res.data.token);
    }
    return res.data;
  },

  async demoLogin(): Promise<{ user: { id: string; email: string; full_name: string }; token: string; is_demo?: boolean }> {
    const res = await apiClient.post('/auth/demo');
    if (typeof window !== 'undefined' && res.data?.token) {
      window.localStorage.setItem('finguard_jwt', res.data.token);
    }
    return res.data;
  },

  async checkSession(): Promise<{
    id: string;
    email: string;
    full_name: string;
  } | null> {
    if (runtimeUseMock) {
      return {
        id: 'mock_demo',
        email: 'demo@finguard.vn',
        full_name: mockLibrary.user_persona.full_name,
      };
    }
    if (typeof window === 'undefined') return null;
    const existing = window.localStorage.getItem('finguard_jwt');
    if (!existing) return null;
    try {
      const res = await apiClient.get('/auth/me');
      if (res.data?.id) return res.data;
      return null;
    } catch {
      window.localStorage.removeItem('finguard_jwt');
      return null;
    }
  },

  async ensureSession(): Promise<boolean> {
    if (runtimeUseMock || typeof window === 'undefined') return true;
    const existing = window.localStorage.getItem('finguard_jwt');
    if (existing) {
      try {
        await apiClient.get('/auth/me');
        return true;
      } catch {
        window.localStorage.removeItem('finguard_jwt');
      }
    }
    try {
      await this.demoLogin();
      return true;
    } catch {
      return false;
    }
  },

  logout(): void {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('finguard_jwt');
    }
  },

  async fetchPersonaFromServer(): Promise<Partial<UserPersona> | null> {
    if (runtimeUseMock) return null;
    const res = await apiClient.get('/users/persona');
    return res.data;
  },

  async updatePersona(payload: {
    full_name?: string;
    monthly_income?: number;
    safe_spending_limit?: number;
    risk_appetite?: 'LOW' | 'MODERATE' | 'HIGH';
    emergency_fund_months?: number;
  }): Promise<Partial<UserPersona>> {
    const res = await apiClient.patch('/users/persona', payload);
    return res.data;
  },
};
