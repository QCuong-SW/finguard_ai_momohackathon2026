import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import PDFDocument = require('pdfkit');
import { IncidentReport } from './entities/incident-report.entity';
import { AiBridgeService } from '../ai-bridge/ai-bridge.service';
import { PrivacyService } from '../privacy/privacy.service';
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
    private readonly privacyService: PrivacyService,
  ) {}

  async createReport(dto: CreateIncidentReportDto, userId: string, ipMasked?: string) {
    const code = `INC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;
    const nowIso = new Date().toISOString();
    const persona = this.memoryStore.getPersonaForUser(userId);

    const attachedScamIds = dto.scam_ids || (dto.attached_scam_id ? [dto.attached_scam_id] : []);
    const attachedTxIds = dto.transaction_ids || dto.attached_tx_ids || [];

    const userTxs = this.memoryStore.transactions.filter((t) => t.user_id === userId);
    const userScans = this.memoryStore.scamScans.filter((s) => s.user_id === userId);

    const totalLoss =
      dto.total_loss !== undefined
        ? dto.total_loss
        : userTxs
            .filter((t) => attachedTxIds.includes(t.id))
            .reduce((sum, t) => sum + t.amount, 0) || 8_500_000;

    const matchedScam =
      attachedScamIds.length > 0
        ? userScans.find((s) => attachedScamIds.includes(s.scan_id))
        : userScans[0] || null;
    const matchedTxs = userTxs.filter((t) =>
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
        user_id: userId,
        incident_code: code,
        status: 'READY_FOR_EXPORT',
        total_financial_loss: totalLoss,
        executive_summary: summary,
        timeline_events: timeline,
        attached_scam_ids: attachedScamIds,
        attached_transaction_ids: attachedTxIds,
        pdf_file_path: `/api/v1/incidents/${code}/download-pdf`,
      });
      const saved = await this.incidentRepo.save(report);
      id = saved.id;
    }

    const stored: StoredIncident = {
      id,
      user_id: userId,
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
    await this.privacyService.recordAudit(
      userId,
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

  async findAll(userId: string, page = 1, limit = 20) {
    const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
    const safePage = Math.max(Number(page) || 1, 1);

    if (this.incidentRepo) {
      const rows = await this.incidentRepo.find({
        where: { user_id: userId },
        order: { created_at: 'DESC' },
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
      });
      const persona = this.memoryStore.getPersonaForUser(userId);
      return rows.map((r) => ({
        id: r.id,
        user_id: r.user_id,
        incident_code: r.incident_code,
        status: r.status || 'READY_FOR_EXPORT',
        generated_at: r.created_at?.toISOString() || new Date().toISOString(),
        victim_info: { name: persona.full_name, masked_phone: persona.masked_phone },
        executive_summary: r.executive_summary,
        total_financial_loss: Number(r.total_financial_loss),
        timeline: r.timeline_events || [],
        evidence_files: ['evidence_chat_screenshot_masked.png', 'bank_statement_extract.pdf'],
        attached_scam_ids: r.attached_scam_ids || [],
        attached_transaction_ids: r.attached_transaction_ids || [],
        download_pdf_url: `/api/v1/incidents/${r.incident_code}/download-pdf`,
      }));
    }

    const filtered = this.memoryStore.incidents.filter((i) => i.user_id === userId);
    const start = (safePage - 1) * safeLimit;
    return filtered.slice(start, start + safeLimit);
  }

  async findOne(idOrCode: string, userId: string): Promise<StoredIncident> {
    if (this.incidentRepo) {
      const isUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrCode);
      const dbRow = await this.incidentRepo.findOne({
        where: isUuid
          ? [
              { id: idOrCode, user_id: userId },
              { incident_code: idOrCode, user_id: userId },
            ]
          : { incident_code: idOrCode, user_id: userId },
      });
      if (dbRow) {
        const persona = this.memoryStore.getPersonaForUser(userId);
        return {
          id: dbRow.id,
          user_id: dbRow.user_id,
          incident_code: dbRow.incident_code,
          status: (dbRow.status as any) || 'READY_FOR_EXPORT',
          generated_at: dbRow.created_at?.toISOString() || new Date().toISOString(),
          victim_info: {
            name: persona.full_name,
            masked_phone: persona.masked_phone,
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

    const found = this.memoryStore.incidents.find(
      (i) => (i.id === idOrCode || i.incident_code === idOrCode) && i.user_id === userId,
    );
    if (found) return found;

    throw new NotFoundException(`Không tìm thấy hồ sơ sự cố ${idOrCode}`);
  }

  async generateIncidentPdf(report: any): Promise<Buffer> {
    const incidentCode = String(report?.incident_code || 'INC-REPORT');
    const createdAtRaw = report?.generated_at || report?.created_at || new Date().toISOString();
    const parsedDate = new Date(createdAtRaw);
    const createdAtFormatted = Number.isNaN(parsedDate.getTime())
      ? String(createdAtRaw)
      : parsedDate.toLocaleString('vi-VN', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });

    const totalLossNum = Number(report?.total_financial_loss ?? report?.total_loss ?? 0);
    const totalLossFormatted = `${(Number.isFinite(totalLossNum) ? totalLossNum : 0).toLocaleString('vi-VN')} VNĐ`;

    const victimName = report?.victim_info?.name || 'Người dùng FinGuard';
    const victimPhone = report?.victim_info?.masked_phone || 'Đã che bảo mật (PII)';
    const executiveSummary =
      report?.executive_summary || 'Không có mô tả tóm tắt diễn biến sự việc.';

    const timelineEvents: Array<{ time?: string; event?: string }> = Array.isArray(
      report?.timeline_events,
    )
      ? report.timeline_events
      : Array.isArray(report?.timeline)
        ? report.timeline
        : [];

    const attachedScamIds: string[] = Array.isArray(report?.attached_scam_ids)
      ? report.attached_scam_ids
      : [];
    const attachedTxIds: string[] = Array.isArray(report?.attached_transaction_ids)
      ? report.attached_transaction_ids
      : [];
    const evidenceFiles: string[] = Array.isArray(report?.evidence_files)
      ? report.evidence_files
      : [];

    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 48,
        info: {
          Title: `FinGuard AI Incident Report - ${incidentCode}`,
          Author: 'FinGuard AI System',
          Subject: `Incident Code: ${incidentCode}`,
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err: Error) => reject(err));

      // Nạp font Unicode (DejaVu Sans) để hiển thị chuẩn tiếng Việt có dấu trên cả Windows & Linux/Docker
      let regularFont = 'Helvetica';
      let boldFont = 'Helvetica-Bold';
      let italicFont = 'Helvetica-Oblique';
      try {
        const regPath = require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf');
        const boldPath = require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf');
        const italicPath = require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans-Oblique.ttf');
        if (fs.existsSync(regPath) && fs.existsSync(boldPath) && fs.existsSync(italicPath)) {
          doc.registerFont('ViRegular', regPath);
          doc.registerFont('ViBold', boldPath);
          doc.registerFont('ViItalic', italicPath);
          regularFont = 'ViRegular';
          boldFont = 'ViBold';
          italicFont = 'ViItalic';
        }
      } catch {
        // Giữ fallback Helvetica nếu thiếu package font
      }

      const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
      const startX = doc.page.margins.left;
      const bottomLimit = () => doc.page.height - doc.page.margins.bottom - 50;

      const ensureSpace = (neededHeight: number) => {
        if (doc.y + neededHeight > bottomLimit()) {
          doc.addPage();
        }
      };

      // --- HEADER ---
      doc
        .font(boldFont)
        .fontSize(11)
        .fillColor('#0f172a')
        .text('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { align: 'center' });
      doc
        .font(boldFont)
        .fontSize(10)
        .text('Độc lập - Tự do - Hạnh phúc', { align: 'center' });
      doc.moveDown(0.3);

      const lineY = doc.y;
      doc
        .moveTo(startX + pageWidth * 0.3, lineY)
        .lineTo(startX + pageWidth * 0.7, lineY)
        .lineWidth(0.8)
        .strokeColor('#64748b')
        .stroke();

      doc.moveDown(0.8);
      doc
        .font(boldFont)
        .fontSize(14)
        .fillColor('#b91c1c')
        .text('BÁO CÁO TỐ GIÁC HÀNH VI LỪA ĐẢO TÀI CHÍNH', { align: 'center' });
      doc.moveDown(0.25);
      doc
        .font(italicFont)
        .fontSize(9)
        .fillColor('#475569')
        .text(`Mã hồ sơ: ${incidentCode}  |  Khởi tạo lúc: ${createdAtFormatted}`, {
          align: 'center',
        });
      doc.moveDown(1);

      // --- SECTION 1: THÔNG TIN VỤ VIỆC ---
      const boxTop = doc.y;
      const boxPadding = 12;
      doc.font(regularFont).fontSize(10);
      const infoLines = [
        `• Mã hồ sơ sự cố: ${incidentCode}`,
        `• Ngày tạo báo cáo: ${createdAtFormatted}`,
        `• Trạng thái hồ sơ: ${report?.status || 'READY_FOR_EXPORT'}`,
        `• Người trình báo (đã che PII): ${victimName} — SĐT: ${victimPhone}`,
        `• Tổng thiệt hại ước tính: ${totalLossFormatted}`,
      ];
      const infoContentHeight = infoLines.length * 16 + boxPadding * 2 + 18;

      doc
        .roundedRect(startX, boxTop, pageWidth, infoContentHeight, 4)
        .fillAndStroke('#f8fafc', '#cbd5e1');

      doc
        .font(boldFont)
        .fontSize(11)
        .fillColor('#0f172a')
        .text('1. THÔNG TIN CHUNG VỤ VIỆC', startX + boxPadding, boxTop + boxPadding);

      let cursorY = boxTop + boxPadding + 20;
      infoLines.forEach((line, idx) => {
        const isLossLine = idx === infoLines.length - 1;
        doc
          .font(isLossLine ? boldFont : regularFont)
          .fontSize(10)
          .fillColor(isLossLine ? '#b91c1c' : '#1e293b')
          .text(line, startX + boxPadding, cursorY, { width: pageWidth - boxPadding * 2 });
        cursorY += 16;
      });

      doc.y = boxTop + infoContentHeight + 14;

      // --- SECTION 2: TÓM TẮT DIỄN BIẾN ---
      ensureSpace(60);
      doc
        .font(boldFont)
        .fontSize(11)
        .fillColor('#0f172a')
        .text('2. TÓM TẮT DIỄN BIẾN SỰ VIỆC', startX);
      doc.moveDown(0.35);
      doc
        .font(regularFont)
        .fontSize(10)
        .fillColor('#1e293b')
        .text(executiveSummary, startX, doc.y, {
          width: pageWidth,
          align: 'justify',
          lineGap: 3,
        });
      doc.moveDown(1);

      // --- SECTION 3: TIMELINE SỰ VIỆC ---
      ensureSpace(70);
      doc
        .font(boldFont)
        .fontSize(11)
        .fillColor('#0f172a')
        .text('3. DÒNG THỜI GIAN DIỄN BIẾN VỤ VIỆC', startX);
      doc.moveDown(0.4);

      const timeColWidth = 130;
      const eventColWidth = pageWidth - timeColWidth;

      const drawTimelineHeader = () => {
        const headerY = doc.y;
        doc
          .rect(startX, headerY, pageWidth, 24)
          .fillAndStroke('#e2e8f0', '#94a3b8');
        doc
          .font(boldFont)
          .fontSize(9.5)
          .fillColor('#0f172a')
          .text('Thời gian', startX + 8, headerY + 7, { width: timeColWidth - 16 })
          .text('Nội dung sự kiện', startX + timeColWidth + 8, headerY + 7, {
            width: eventColWidth - 16,
          });
        doc.y = headerY + 24;
      };

      if (timelineEvents.length === 0) {
        doc
          .font(italicFont)
          .fontSize(10)
          .fillColor('#64748b')
          .text('Chưa có mốc thời gian chi tiết được ghi nhận.', startX);
      } else {
        drawTimelineHeader();
        for (const item of timelineEvents) {
          const timeText = String(item?.time || '-');
          const eventText = String(item?.event || '');

          doc.font(regularFont).fontSize(9.5);
          const timeH = doc.heightOfString(timeText, { width: timeColWidth - 16 });
          const eventH = doc.heightOfString(eventText, { width: eventColWidth - 16 });
          const rowHeight = Math.max(timeH, eventH) + 14;

          if (doc.y + rowHeight > bottomLimit()) {
            doc.addPage();
            drawTimelineHeader();
          }

          const rowY = doc.y;
          doc
            .rect(startX, rowY, timeColWidth, rowHeight)
            .strokeColor('#cbd5e1')
            .lineWidth(0.7)
            .stroke();
          doc
            .rect(startX + timeColWidth, rowY, eventColWidth, rowHeight)
            .strokeColor('#cbd5e1')
            .lineWidth(0.7)
            .stroke();

          doc
            .font(boldFont)
            .fontSize(9.5)
            .fillColor('#334155')
            .text(timeText, startX + 8, rowY + 7, { width: timeColWidth - 16 });
          doc
            .font(regularFont)
            .fontSize(9.5)
            .fillColor('#1e293b')
            .text(eventText, startX + timeColWidth + 8, rowY + 7, {
              width: eventColWidth - 16,
            });

          doc.y = rowY + rowHeight;
        }
      }
      doc.moveDown(1);

      // --- SECTION 4: BẰNG CHỨNG ĐÍNH KÈM ---
      ensureSpace(80);
      doc
        .font(boldFont)
        .fontSize(11)
        .fillColor('#0f172a')
        .text('4. DANH SÁCH BẰNG CHỨNG ĐÍNH KÈM', startX);
      doc.moveDown(0.35);

      doc
        .font(boldFont)
        .fontSize(9.5)
        .fillColor('#334155')
        .text('• Mã phân tích lừa đảo liên quan (attached_scam_ids):', startX);
      doc
        .font(regularFont)
        .fontSize(9.5)
        .fillColor('#1e293b')
        .text(
          attachedScamIds.length > 0 ? attachedScamIds.join(', ') : 'Không có mã quét đính kèm',
          startX + 14,
        );
      doc.moveDown(0.3);

      if (attachedTxIds.length > 0) {
        doc
          .font(boldFont)
          .fontSize(9.5)
          .fillColor('#334155')
          .text('• Mã giao dịch bất thường liên quan (attached_transaction_ids):', startX);
        doc
          .font(regularFont)
          .fontSize(9.5)
          .fillColor('#1e293b')
          .text(attachedTxIds.join(', '), startX + 14);
        doc.moveDown(0.3);
      }

      doc
        .font(boldFont)
        .fontSize(9.5)
        .fillColor('#334155')
        .text('• Tệp bằng chứng số đính kèm (evidence_files):', startX);
      if (evidenceFiles.length === 0) {
        doc
          .font(italicFont)
          .fontSize(9.5)
          .fillColor('#64748b')
          .text('Không có tệp bằng chứng đính kèm.', startX + 14);
      } else {
        for (const file of evidenceFiles) {
          ensureSpace(18);
          doc
            .font(regularFont)
            .fontSize(9.5)
            .fillColor('#1e293b')
            .text(`- ${file}`, startX + 14);
        }
      }

      // --- FOOTER ---
      doc.moveDown(1.4);
      ensureSpace(36);
      const footerLineY = doc.y;
      doc
        .moveTo(startX, footerLineY)
        .lineTo(startX + pageWidth, footerLineY)
        .lineWidth(0.6)
        .strokeColor('#cbd5e1')
        .stroke();
      doc.moveDown(0.5);
      doc
        .font(italicFont)
        .fontSize(8.5)
        .fillColor('#475569')
        .text(
          'Báo cáo được khởi tạo tự động bởi Hệ thống FinGuard AI - Phục vụ công tác tra soát của Ngân hàng và Cơ quan chức năng',
          startX,
          doc.y,
          { width: pageWidth, align: 'center' },
        );

      doc.end();
    });
  }

  private escapeHtml(value: string): string {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  renderPrintableHtml(report: StoredIncident): string {
    const esc = (v: string) => this.escapeHtml(v);
    const timelineRows = report.timeline
      .map(
        (t) =>
          `<tr><td style="padding:8px;border:1px solid #cbd5e1;white-space:nowrap;">${esc(t.time)}</td><td style="padding:8px;border:1px solid #cbd5e1;">${esc(t.event)}</td></tr>`,
      )
      .join('');
    const evidenceList = report.evidence_files.map((f) => `<li>${esc(f)}</li>`).join('');

    return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Hồ sơ trình báo sự cố - ${esc(report.incident_code)}</title>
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
  <div class="meta">Mã hồ sơ: <strong>${esc(report.incident_code)}</strong> · Thời gian xuất: ${esc(report.generated_at)} · Tạo bởi FinGuard AI</div>
  <div class="box">
    <strong>1. Thông tin người trình báo (đã che PII):</strong><br/>
    Họ tên: ${esc(report.victim_info.name)} · SĐT: ${esc(report.victim_info.masked_phone)}<br/>
    Tổng thiệt hại ước tính: <strong>${report.total_financial_loss.toLocaleString('vi-VN')} VNĐ</strong>
  </div>
  <div class="box">
    <strong>2. Tóm tắt diễn biến sự việc:</strong>
    <p>${esc(report.executive_summary)}</p>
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
