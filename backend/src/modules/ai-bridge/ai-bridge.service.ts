import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import axios from 'axios';
import { ConfigService } from '@nestjs/config';

export interface NormalizedCitation {
  source: string;
  page: string;
  excerpt: string;
}

@Injectable()
export class AiBridgeService {
  private readonly logger = new Logger(AiBridgeService.name);
  private readonly aiUrl: string;
  private readonly internalApiKey: string;
  private readonly allowMockFallback: boolean;

  constructor(private configService: ConfigService) {
    this.aiUrl = this.configService.get<string>('AI_ENGINE_URL', 'http://localhost:8000');
    this.internalApiKey = (this.configService.get<string>('INTERNAL_API_KEY') || '').trim();
    const isProd = this.configService.get<string>('NODE_ENV') === 'production';
    const explicitMock = this.configService.get<string>('ALLOW_MOCK_FALLBACK');
    this.allowMockFallback =
      explicitMock !== undefined ? explicitMock === 'true' : !isProd;
  }

  private internalHeaders(): Record<string, string> {
    return this.internalApiKey ? { 'X-Internal-Api-Key': this.internalApiKey } : {};
  }

  private assertFallbackAllowed(feature: string, errorMessage: string): void {
    this.logger.warn(`AI Engine (${feature}) unavailable: ${errorMessage}`);
    if (!this.allowMockFallback) {
      throw new ServiceUnavailableException(
        'Hệ thống phân tích AI đang tạm thời quá tải hoặc bảo trì. Vui lòng thử lại sau ít phút.',
      );
    }
  }

  // 1. Gửi sang AI Scam Pipeline (/api/v1/ai/scam/analyze)
  async analyzeScam(payload: { type: string; content: string; context?: string }) {
    try {
      const response = await axios.post(`${this.aiUrl}/api/v1/ai/scam/analyze`, payload, {
        timeout: 25000,
        headers: this.internalHeaders(),
      });
      const data = response.data;
      return {
        ...data,
        url_analysis: data.url_analysis
          ? {
              url: data.url_analysis.url || this.extractFirstUrl(payload.content) || '',
              is_phishing: Boolean(data.url_analysis.is_phishing),
              domain_age_days: data.url_analysis.domain_age_days ?? 3,
              warning: data.url_analysis.warning || '',
            }
          : null,
      };
    } catch (error: any) {
      this.assertFallbackAllowed('scam/analyze', error.message);
      return this.getMockScamResult(payload.type, payload.content);
    }
  }

  // 1b. Gửi ảnh chụp màn hình / tệp đính kèm sang AI Vision Pipeline (/api/v1/ai/scam/analyze-file)
  async analyzeScamImage(
    buffer: Buffer,
    filename: string,
    mimetype: string,
    context?: string,
  ) {
    try {
      const form = new FormData();
      const blob = new Blob([new Uint8Array(buffer)], {
        type: mimetype || 'image/png',
      });
      form.append('file', blob, filename || 'screenshot.png');
      if (context) {
        form.append('context', context);
      }

      const res = await fetch(`${this.aiUrl}/api/v1/ai/scam/analyze-file`, {
        method: 'POST',
        headers: this.internalHeaders(),
        body: form,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data: any = await res.json();
      return {
        ...data,
        url_analysis: data.url_analysis
          ? {
              url:
                data.url_analysis.url ||
                this.extractFirstUrl(data.extracted_text || '') ||
                '',
              is_phishing: Boolean(data.url_analysis.is_phishing),
              domain_age_days: data.url_analysis.domain_age_days ?? 3,
              warning: data.url_analysis.warning || '',
            }
          : null,
      };
    } catch (error: any) {
      this.assertFallbackAllowed('scam/analyze-file', error.message);
      return {
        ...this.getMockScamResult('IMAGE', filename),
        extracted_text: '',
      };
    }
  }

  // 2. Gửi sang AI RAG Pipeline bóc tách bẫy tài liệu (/api/v1/ai/rag/analyze-doc)
  async analyzeDocument(docName: string, textContent: string) {
    try {
      const response = await axios.post(
        `${this.aiUrl}/api/v1/ai/rag/analyze-doc`,
        { doc_name: docName, text: textContent },
        { timeout: 30000, headers: this.internalHeaders() },
      );
      const data = response.data;
      return {
        document_name: data.document_name || data.doc_name || docName,
        doc_type: data.doc_type || this.inferDocType(docName, textContent),
        risk_rating: data.risk_rating || 'MEDIUM_RISK',
        summary: data.summary,
        hidden_traps: (data.hidden_traps || []).map((t: any, idx: number) => ({
          category: t.category || 'Điều khoản rủi ro',
          clause_snippet: t.clause_snippet || '',
          trap_warning: t.trap_warning || '',
          page_ref: t.page_ref || `Điều khoản #${idx + 1}`,
        })),
        suggested_questions: data.suggested_questions || [],
        rag_references: data.rag_references || [],
      };
    } catch (error: any) {
      this.assertFallbackAllowed('rag/analyze-doc', error.message);
      return this.getMockRagResult(docName, textContent);
    }
  }

  // 2a. Gửi tệp hợp đồng thật (Word/Excel/PDF/PPT/MD/TXT/Ảnh) sang AI Multimodal (/api/v1/ai/rag/analyze-file)
  async analyzeDocumentFile(
    buffer: Buffer,
    filename: string,
    mimetype: string,
  ) {
    try {
      const form = new FormData();
      const blob = new Blob([new Uint8Array(buffer)], {
        type: mimetype || 'application/octet-stream',
      });
      form.append('file', blob, filename || 'contract.pdf');

      const res = await fetch(`${this.aiUrl}/api/v1/ai/rag/analyze-file`, {
        method: 'POST',
        headers: this.internalHeaders(),
        body: form,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data: any = await res.json();
      return {
        document_name: data.document_name || data.doc_name || filename,
        doc_type: data.doc_type || this.inferDocType(filename, data.extracted_text || data.summary || ''),
        file_category: data.file_category || 'unknown',
        unit_summary: data.unit_summary || '',
        risk_rating: data.risk_rating || 'MEDIUM_RISK',
        summary: data.summary,
        hidden_traps: (data.hidden_traps || []).map((t: any, idx: number) => ({
          category: t.category || 'Điều khoản rủi ro',
          clause_snippet: t.clause_snippet || '',
          trap_warning: t.trap_warning || '',
          page_ref: t.page_ref || `Điều khoản #${idx + 1}`,
        })),
        suggested_questions: data.suggested_questions || [],
        extracted_text: data.extracted_text || '',
        rag_references: data.rag_references || [],
      };
    } catch (error: any) {
      this.assertFallbackAllowed('rag/analyze-file', error.message);
      return {
        ...this.getMockRagResult(filename, ''),
        file_category: 'unknown',
        unit_summary: '',
        extracted_text: '',
      };
    }
  }

  // 2b. Hỏi đáp trực tiếp với hợp đồng (Stateless RAG Q&A -> /api/v1/ai/rag/chat)
  async chatWithDocument(
    docName: string,
    documentText: string,
    question: string,
  ): Promise<{ answer: string; citations: NormalizedCitation[] }> {
    try {
      const response = await axios.post(
        `${this.aiUrl}/api/v1/ai/rag/chat`,
        { doc_name: docName, document_text: documentText, question },
        { timeout: 25000, headers: this.internalHeaders() },
      );
      const data = response.data;
      const rawCitations: any[] = Array.isArray(data.citations) ? data.citations : [];
      const normalized: NormalizedCitation[] = rawCitations.map((c) => {
        if (typeof c === 'string') {
          return {
            source: docName,
            page: 'Quy định tham chiếu',
            excerpt: c,
          };
        }
        return {
          source: c.source || docName,
          page: c.page || 'Điều khoản hợp đồng',
          excerpt: c.excerpt || '',
        };
      });
      return {
        answer: data.answer,
        citations: normalized,
      };
    } catch (error: any) {
      this.assertFallbackAllowed('rag/chat', error.message);
      return this.getMockRagChatResult(docName, documentText, question);
    }
  }

  // 3. Gửi sang AI Persona & Decision Advisor (/api/v1/ai/advisor/recommend)
  async getAdvice(proposedAction: any, persona: any) {
    const adviceId = `adv_${Math.floor(1000 + Math.random() * 8999)}`;
    try {
      const response = await axios.post(
        `${this.aiUrl}/api/v1/ai/advisor/recommend`,
        { action: proposedAction, persona },
        { timeout: 25000, headers: this.internalHeaders() },
      );
      return {
        advice_id: response.data.advice_id || adviceId,
        ...response.data,
      };
    } catch (error: any) {
      this.assertFallbackAllowed('advisor/recommend', error.message);
      return {
        advice_id: adviceId,
        ...this.getMockAdvisorResult(proposedAction, persona),
      };
    }
  }

  // 4. Tổng hợp Hồ sơ Trình báo Sự cố bằng AI (/api/v1/ai/incidents/summarize)
  async summarizeIncident(payload: {
    custom_summary?: string;
    total_loss: number;
    scam_evidence?: any;
    flagged_transactions?: any[];
  }) {
    try {
      const response = await axios.post(
        `${this.aiUrl}/api/v1/ai/incidents/summarize`,
        payload,
        { timeout: 25000, headers: this.internalHeaders() },
      );
      return response.data;
    } catch (error: any) {
      this.logger.warn(`AI Engine Incident Summarizer offline: ${error.message}`);
      return null;
    }
  }

  private extractFirstUrl(text: string): string | null {
    const match = (text || '').match(/https?:\/\/[^\s<>"]+/i);
    return match ? match[0].replace(/[.,);!]+$/, '') : null;
  }

  private inferDocType(
    docName: string,
    text: string,
  ): 'LOAN_CONTRACT' | 'CREDIT_TERMS' | 'INVESTMENT_PROPOSAL' | 'REGULATION_GUIDE' {
    const combined = `${docName} ${text}`.toLowerCase();
    if (combined.includes('thẻ tín dụng') || combined.includes('credit')) return 'CREDIT_TERMS';
    if (combined.includes('đầu tư') || combined.includes('invest')) return 'INVESTMENT_PROPOSAL';
    if (combined.includes('ncsc') || combined.includes('cẩm nang')) return 'REGULATION_GUIDE';
    return 'LOAN_CONTRACT';
  }

  // Fallback mocks khi AI Engine (:8000) chưa bật
  private getMockScamResult(type: string, content: string) {
    const lower = (content || '').toLowerCase();
    const detectedUrl = this.extractFirstUrl(content);
    const isPhishingUrl = Boolean(
      detectedUrl &&
        (/(\.online|\.xyz|\.top|\.vip|\.cc)/i.test(detectedUrl) ||
          lower.includes('momo-support') ||
          lower.includes('phat-nguoi')),
    );
    const isHighRisk =
      isPhishingUrl ||
      lower.includes('công an') ||
      lower.includes('csgt') ||
      lower.includes('phạt nguội') ||
      lower.includes('otp') ||
      lower.includes('khóa tài khoản') ||
      lower.includes('nâng hạn mức');

    if (isHighRisk) {
      return {
        risk_score: isPhishingUrl ? 92 : 86,
        risk_level: 'CRITICAL',
        summary:
          'Phát hiện kịch bản giả mạo Cơ quan Công an / Tổ chức tài chính và gây áp lực khẩn cấp nhằm chiếm đoạt tài sản.',
        psychological_manipulation: [
          {
            tactic: 'Authority Impersonation (Mạo danh quyền lực)',
            evidence: content.slice(0, 65),
            explanation: 'Kẻ gian tự xưng cơ quan có thẩm quyền hoặc ngân hàng để ép nạn nhân làm theo.',
          },
          {
            tactic: 'Fear Inducement & False Urgency (Tạo sợ hãi & Gấp gáp ảo)',
            evidence: lower.includes('24h') ? 'nộp ngay trong 24h' : content.slice(0, 50),
            explanation: 'Tạo áp lực thời gian khiến nạn nhân hoảng loạn và không kịp kiểm chứng.',
          },
        ],
        url_analysis: detectedUrl
          ? {
              url: detectedUrl,
              is_phishing: isPhishingUrl,
              domain_age_days: isPhishingUrl ? 3 : 365,
              warning: isPhishingUrl
                ? 'Tên miền sử dụng đuôi giá rẻ (.online/.xyz) không thuộc hệ thống chính thức (.gov.vn / momo.vn).'
                : 'Đường dẫn cần được kiểm tra nguồn gốc trước khi đăng nhập.',
            }
          : null,
        actionable_checklist: [
          'TUYỆT ĐỐI KHÔNG truy cập vào đường link lạ hoặc cung cấp mã OTP.',
          'Cơ quan Công an và Ngân hàng KHÔNG làm việc hay thu phạt qua Zalo/SMS.',
          'Kiểm tra thông tin trực tiếp tại cổng chính thức (csgt.vn hoặc ứng dụng ngân hàng/MoMo).',
          'Chặn và báo cáo số điện thoại/tài khoản này qua đầu số 156.',
        ],
      };
    }

    return {
      risk_score: 14,
      risk_level: 'SAFE',
      summary: 'Nội dung thông thường, chưa phát hiện dấu hiệu thao túng tâm lý hay đường link giả mạo.',
      psychological_manipulation: [],
      url_analysis: detectedUrl
        ? {
            url: detectedUrl,
            is_phishing: false,
            domain_age_days: 365,
            warning: 'Chưa phát hiện dấu hiệu giả mạo rõ rệt trên đường dẫn này.',
          }
        : null,
      actionable_checklist: [
        'Tiếp tục duy trì thói quen kiểm tra kỹ tên chủ tài khoản nhận trước khi chuyển tiền.',
      ],
    };
  }

  private getMockRagResult(docName: string, textContent: string) {
    const docType = this.inferDocType(docName, textContent);
    return {
      document_name: docName,
      doc_type: docType,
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
    };
  }

  private getMockRagChatResult(
    docName: string,
    documentText: string,
    question: string,
  ): { answer: string; citations: NormalizedCitation[] } {
    const q = question.toLowerCase();
    if (q.includes('lãi') || q.includes('tổng')) {
      return {
        answer:
          'Theo hợp đồng, 3 tháng đầu áp dụng mức ưu đãi 0,99%/tháng, từ tháng thứ 4 trở đi thả nổi không có trần (theo TT 39/2016/TT-NHNN bên cho vay phải nêu rõ công thức lãi tham chiếu + biên độ). Bạn nên yêu cầu ghi rõ trần lãi suất bằng văn bản trước khi ký.',
        citations: [
          {
            source: docName,
            page: 'Trang 3, Điều 4.1',
            excerpt:
              'Lãi suất ưu đãi 0.99%/tháng cho 3 tháng đầu, sau đó áp dụng biểu phí điều chỉnh theo chính sách từng thời kỳ.',
          },
        ],
      };
    }
    if (q.includes('phạt') || q.includes('tất toán') || q.includes('chậm')) {
      return {
        answer:
          'Phí tất toán trước hạn 15% trên dư nợ còn lại cao gấp 3 lần thông lệ ngân hàng thương mại (3%–5%). Ngoài ra lãi suất quá hạn theo quy định tối đa bằng 150% lãi suất trong hạn.',
        citations: [
          {
            source: docName,
            page: 'Trang 5, Điều 7.3',
            excerpt:
              'Bên vay nếu thanh toán trước thời hạn sẽ chịu phí vi phạm hợp đồng tương đương 15% trên dư nợ còn lại.',
          },
        ],
      };
    }
    return {
      answer: `Căn cứ tài liệu "${docName}" và quy chuẩn Thông tư 39/43/TT-NHNN cùng Nghị định 13/2023/NĐ-CP, tổ chức tín dụng không được phép gọi điện làm phiền người thân không có nghĩa vụ trả nợ và phải minh bạch mọi loại phí trước khi ký.`,
      citations: [
        {
          source: docName,
          page: 'Điều khoản tham chiếu',
          excerpt: (documentText || 'Quy chuẩn pháp lý vay tiêu dùng Việt Nam').slice(0, 160),
        },
      ],
    };
  }

  private getMockAdvisorResult(action: any, persona: any) {
    const amount = Number(action?.amount || 0);
    const safeLimit = Number(persona?.safe_spending_limit || 5_000_000);
    const ratio = safeLimit > 0 ? amount / safeLimit : 1;

    if (ratio <= 0.3 && action?.proposed_action === 'SPENDING') {
      return {
        recommendation: 'PROCEED',
        headline: 'Khoản chi nằm gọn trong hạn mức an toàn tháng này, bạn có thể tiến hành.',
        personalized_analysis: {
          current_budget_status: `Khoản chi ${amount.toLocaleString('vi-VN')}đ nằm trong hạn mức chi tiêu an toàn (${safeLimit.toLocaleString('vi-VN')}đ).`,
          upcoming_obligations: 'Các nghĩa vụ cố định cuối tháng (tiền thuê nhà 4.500.000đ, điện nước 800.000đ) vẫn được bảo đảm.',
          emergency_fund_impact: 'Quỹ dự phòng khẩn cấp không bị ảnh hưởng.',
        },
        action_options: [
          {
            option: 'Thanh toán trực tiếp từ số dư khả dụng',
            description: 'Tránh trả góp không cần thiết để không phát sinh phí chuyển đổi.',
          },
        ],
      };
    }

    if (ratio >= 2 || action?.proposed_action === 'BORROWING') {
      return {
        recommendation: 'STRONGLY_DISCOURAGED',
        headline: 'Khuyến cáo KHÔNG NÊN thực hiện khoản cam kết này ngay lúc này!',
        personalized_analysis: {
          current_budget_status: `Khoản chi ${amount.toLocaleString('vi-VN')}đ vượt quá ngưỡng chi an toàn ${safeLimit.toLocaleString('vi-VN')}đ theo hồ sơ cá nhân.`,
          upcoming_obligations: 'Cộng dồn tiền thuê nhà và hóa đơn cuối tháng sẽ đẩy áp lực dòng tiền vượt ngưỡng an toàn DTI 35%.',
          emergency_fund_impact: 'Có nguy cơ rút cạn quỹ dự phòng khẩn cấp nếu phát sinh biến cố.',
        },
        action_options: [
          {
            option: 'Kiểm tra kỹ hợp đồng bằng RAG Studio trước khi ký',
            description: 'Rà soát lãi suất thả nổi và phí phạt tất toán trước hạn.',
          },
          {
            option: 'Tích lũy mục tiêu 3–4 tháng',
            description: 'Trích 20% thu nhập hàng tháng thay vì vay tiêu dùng lãi cao.',
          },
        ],
      };
    }

    return {
      recommendation: 'CAUTION_HOLD',
      headline: 'Cân nhắc hoãn khoản chi này sang tháng sau để tránh hụt ngân sách thiết yếu!',
      personalized_analysis: {
        current_budget_status: `Khoản chi ${amount.toLocaleString('vi-VN')}đ chiếm tỷ trọng lớn so với ngân sách mua sắm còn lại trong tháng.`,
        upcoming_obligations: 'Dựa trên chu kỳ của bạn, ngày 28 hàng tháng cần thanh toán tiền thuê nhà (4.500.000đ) và điện nước (800.000đ).',
        emergency_fund_impact: 'Nếu chi ngay hôm nay, quỹ dự phòng khẩn cấp có nguy cơ giảm xuống dưới ngưỡng an toàn.',
      },
      action_options: [
        {
          option: 'Trì hoãn mua sắm sau ngày nhận lương',
          description: 'Đợi sau ngày 05 tháng sau để không ảnh hưởng tiền nhà và hóa đơn cố định.',
        },
        {
          option: 'Chia nhỏ trả góp 6 tháng 0% (không phí chuyển đổi)',
          description: 'Mỗi tháng chỉ trích khoảng 700.000đ, giữ tổng DTI trong ngưỡng an toàn.',
        },
      ],
    };
  }
}
