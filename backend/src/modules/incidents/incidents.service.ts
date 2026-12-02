import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { IncidentReport } from './entities/incident-report.entity';
import { AiBridgeService } from '../ai-bridge/ai-bridge.service';
import { MemoryStoreService, StoredIncident } from '../../common/storage/memory-store.service';
import { CreateIncidentReportDto } from './dto/create-incident.dto';

@Injectable()
export class IncidentsService {
  constructor(
    @Optional()
    @InjectRepository(IncidentReport)
    private readonly incidentRepo: Repository<IncidentReport> | null,
    private readonly memoryStore: MemoryStoreService,
    private readonly aiBridge: AiBridgeService,
  ) {}

  async createReport(dto: CreateIncidentReportDto, ipMasked?: string) {
    const code = `INC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;
    const nowIso = new Date().toISOString();
    const persona = this.memoryStore.persona;

    const attachedScamIds = dto.scam_ids || (dto.attached_scam_id ? [dto.attached_scam_id] : []);
    const attachedTxIds = dto.transaction_ids || dto.attached_tx_ids || [];

    const totalLoss =
      dto.total_loss !== undefined
        ? dto.total_loss
        : this.memoryStore.transactions
            .filter((t) => attachedTxIds.includes(t.id))
            .reduce((sum, t) => sum + t.amount, 0) || 8_500_000;

    const matchedScam =
      attachedScamIds.length > 0
        ? this.memoryStore.scamScans.find((s) => attachedScamIds.includes(s.scan_id))
        : this.memoryStore.scamScans[0] || null;
    const matchedTxs = this.memoryStore.transactions.filter((t) =>
      attachedTxIds.length > 0 ? attachedTxIds.includes(t.id) : t.is_anomaly && t.status !== 'VERIFIED',
    );

    const aiDraft = await this.aiBridge.summarizeIncident({
      custom_summary: dto.summary,
      total_loss: totalLoss,
      scam_evidence: matchedScam
        ? {
            risk_score: matchedScam.risk_score,
            risk_level: matchedScam.risk_level,
            summary: matchedScam.summary,
            content_masked: matchedScam.original_content_masked,
            url_analysis: matchedScam.url_analysis,
          }
        : undefined,
      flagged_transactions: matchedTxs.map((t) => ({
        amount: t.amount,
        recipient: t.recipient,
        timestamp: t.timestamp,
        reason: t.anomaly_reason,
      })),
    });

    const timeline =
      dto.timeline && dto.timeline.length > 0
        ? dto.timeline
        : aiDraft?.timeline && aiDraft.timeline.length > 0
        ? aiDraft.timeline
        : [
            {
              time: '09:15',
              event: "Nhận tin nhắn / cuộc gọi nghi ngờ giả mạo cơ quan chức năng hoặc ngân hàng.",
            },
            {
              time: '09:22',
              event: 'Hệ thống FinGuard AI phát hiện đường link phishing và chiêu thức thao túng tâm lý.',
            },
            {
              time: '09:25',
              event: `Ghi nhận biến động tài chính bất thường (tổng thiệt hại ước tính ${totalLoss.toLocaleString('vi-VN')}đ).`,
            },
          ];

    const summary =
      aiDraft?.executive_summary ||
      dto.summary?.trim() ||
      'Vụ việc lừa đảo mạo danh tổ chức tài chính/cơ quan chức năng. Hồ sơ đã được FinGuard AI tự động che thông tin nhạy cảm và đóng gói bằng chứng sẵn sàng trình báo.';

    let id = `inc_${randomUUID().slice(0, 8)}`;

    if (this.incidentRepo) {
      const report = this.incidentRepo.create({
        user_id: dto.user_id || null,
        incident_code: code,
        status: 'READY_FOR_EXPORT',
        total_financial_loss: totalLoss,
        executive_summary: summary,
        timeline_events: timeline,
        attached_scam_ids: attachedScamIds,
        attached_transaction_ids: attachedTxIds,
        pdf_file_path: `/exports/${code}.pdf`,
      });
      const saved = await this.incidentRepo.save(report);
      id = saved.id;
    }

    const stored: StoredIncident = {
      id,
      user_id: dto.user_id || null,
      incident_code: code,
      status: 'READY_FOR_EXPORT',
      generated_at: nowIso,
      victim_info: {
        name: persona.full_name,
        masked_phone: persona.masked_phone,
      },
      executive_summary: summary,
      total_financial_loss: totalLoss,
      timeline,
      evidence_files: [
        'evidence_chat_screenshot_masked.png',
        'evidence_phishing_url_analysis.json',
        'bank_statement_extract.pdf',
      ],
      attached_scam_ids: attachedScamIds,
      attached_transaction_ids: attachedTxIds,
      download_pdf_url: `/api/v1/incidents/${code}/download-pdf`,
    };

    this.memoryStore.incidents.unshift(stored);
    this.memoryStore.addAuditLog(
      'EXPORT',
      `Đóng gói hồ sơ sự cố ${code} (thiệt hại ${totalLoss.toLocaleString('vi-VN')}đ) sẵn sàng trình báo`,
      ipMasked,
    );

    return {
      incident_code: stored.incident_code,
      status: stored.status,
      generated_at: stored.generated_at,
      victim_info: stored.victim_info,
      executive_summary: stored.executive_summary,
      total_financial_loss: stored.total_financial_loss,
      timeline: stored.timeline,
      evidence_files: stored.evidence_files,
      download_pdf_url: stored.download_pdf_url,
    };
  }

  async findAll() {
    if (this.incidentRepo) {
      const rows = await this.incidentRepo.find({ order: { created_at: 'DESC' } });
      if (rows.length > 0) return rows;
    }
    return this.memoryStore.incidents;
  }

  async findOne(idOrCode: string): Promise<StoredIncident> {
    const found = this.memoryStore.incidents.find(
      (i) => i.id === idOrCode || i.incident_code === idOrCode,
    );
    if (found) return found;

    if (this.incidentRepo) {
      const dbRow = await this.incidentRepo.findOne({
        where: [{ id: idOrCode }, { incident_code: idOrCode }],
      });
      if (dbRow) {
        return {
          id: dbRow.id,
          user_id: dbRow.user_id,
          incident_code: dbRow.incident_code,
          status: (dbRow.status as any) || 'READY_FOR_EXPORT',
          generated_at: dbRow.created_at?.toISOString() || new Date().toISOString(),
          victim_info: {
            name: this.memoryStore.persona.full_name,
            masked_phone: this.memoryStore.persona.masked_phone,
          },
          executive_summary: dbRow.executive_summary,
          total_financial_loss: Number(dbRow.total_financial_loss),
          timeline: dbRow.timeline_events || [],
          evidence_files: ['evidence_chat_screenshot_masked.png', 'bank_statement_extract.pdf'],
          attached_scam_ids: dbRow.attached_scam_ids || [],
          attached_transaction_ids: dbRow.attached_transaction_ids || [],
          download_pdf_url: `/api/v1/incidents/${dbRow.incident_code}/download-pdf`,
        };
      }
    }

    throw new NotFoundException(`Không tìm thấy hồ sơ sự cố ${idOrCode}`);
  }

  renderPrintableHtml(report: StoredIncident): string {
    const timelineRows = report.timeline
      .map(
        (t) =>
          `<tr><td style="padding:8px;border:1px solid #cbd5e1;white-space:nowrap;">${t.time}</td><td style="padding:8px;border:1px solid #cbd5e1;">${t.event}</td></tr>`,
      )
      .join('');
    const evidenceList = report.evidence_files.map((f) => `<li>${f}</li>`).join('');

    return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Hồ sơ trình báo sự cố - ${report.incident_code}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #0f172a; max-width: 820px; margin: 32px auto; line-height: 1.6; }
    h1 { color: #b91c1c; font-size: 22px; margin-bottom: 4px; }
    .meta { color: #475569; font-size: 13px; margin-bottom: 20px; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  </style>
</head>
<body>
  <h1>ĐƠN TRÌNH BÁO SỰ CỐ LỪA ĐẢO TÀI CHÍNH TRỰC TUYẾN</h1>
  <div class="meta">Mã hồ sơ: <strong>${report.incident_code}</strong> · Thời gian xuất: ${report.generated_at} · Tạo bởi FinGuard AI</div>
  <div class="box">
    <strong>1. Thông tin người trình báo (đã che PII):</strong><br/>
    Họ tên: ${report.victim_info.name} · SĐT: ${report.victim_info.masked_phone}<br/>
    Tổng thiệt hại ước tính: <strong>${report.total_financial_loss.toLocaleString('vi-VN')} VNĐ</strong>
  </div>
  <div class="box">
    <strong>2. Tóm tắt diễn biến sự việc:</strong>
    <p>${report.executive_summary}</p>
  </div>
  <div class="box">
    <strong>3. Dòng thời gian chi tiết:</strong>
    <table><thead><tr><th style="text-align:left;padding:8px;border:1px solid #cbd5e1;">Thời gian</th><th style="text-align:left;padding:8px;border:1px solid #cbd5e1;">Sự kiện</th></tr></thead><tbody>${timelineRows}</tbody></table>
  </div>
  <div class="box">
    <strong>4. Tệp bằng chứng đính kèm:</strong>
    <ul>${evidenceList}</ul>
  </div>
</body>
</html>`;
  }
}
