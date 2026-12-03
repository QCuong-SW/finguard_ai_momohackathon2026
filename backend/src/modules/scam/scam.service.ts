import { Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { ScamScan } from './entities/scam-scan.entity';
import { AiBridgeService } from '../ai-bridge/ai-bridge.service';
import { PrivacyService } from '../privacy/privacy.service';
import { MemoryStoreService, StoredScamScan } from '../../common/storage/memory-store.service';
import { maskPiiText } from '../../common/utils/pii-sanitizer.util';
import { ScanContentDto } from './dto/scan-content.dto';

@Injectable()
export class ScamService {
  constructor(
    @Optional()
    @InjectRepository(ScamScan)
    private readonly scamRepo: Repository<ScamScan> | null,
    private readonly aiBridge: AiBridgeService,
    private readonly memoryStore: MemoryStoreService,
    private readonly privacyService: PrivacyService,
  ) {}

  async scan(
    payload: ScanContentDto,
    userId: string,
    meta?: { piiMaskedCount?: number; ipMasked?: string },
  ) {
    if (meta?.piiMaskedCount && meta.piiMaskedCount > 0) {
      await this.privacyService.recordAudit(
        userId,
        'PII_MASK',
        `Tự động che ${meta.piiMaskedCount} trường thông tin nhạy cảm trước khi gửi AI phân tích`,
        meta.ipMasked,
      );
    }

    const aiResult = await this.aiBridge.analyzeScam({
      type: payload.type,
      content: payload.content,
      context: payload.context,
    });

    const scannedAtDisplay = new Date().toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    let scanId = `scam_scan_${randomUUID().slice(0, 8)}`;

    if (this.scamRepo) {
      const scanRecord = this.scamRepo.create({
        user_id: userId,
        input_type: payload.type,
        original_content_masked: payload.content,
        risk_score: aiResult.risk_score,
        risk_level: aiResult.risk_level,
        summary: aiResult.summary,
        manipulation_tactics: aiResult.psychological_manipulation || [],
        xai_explanation: aiResult,
        actionable_checklist: aiResult.actionable_checklist || [],
      });
      const saved = await this.scamRepo.save(scanRecord);
      scanId = saved.id;
    }

    const record: StoredScamScan = {
      scan_id: scanId,
      user_id: userId,
      input_type: payload.type,
      original_content_masked: payload.content,
      risk_score: aiResult.risk_score,
      risk_level: aiResult.risk_level,
      summary: aiResult.summary,
      psychological_manipulation: aiResult.psychological_manipulation || [],
      url_analysis: aiResult.url_analysis ?? null,
      actionable_checklist: aiResult.actionable_checklist || [],
      rag_references: aiResult.rag_references || [],
      scanned_at: scannedAtDisplay,
    };
    this.memoryStore.scamScans.unshift(record);

    await this.privacyService.recordAudit(
      userId,
      'SCAN',
      `Hoàn tất phân tích (${payload.type}) — Mức rủi ro: ${aiResult.risk_level} (${aiResult.risk_score}/100)`,
      meta?.ipMasked,
    );

    return {
      scan_id: scanId,
      risk_score: record.risk_score,
      risk_level: record.risk_level,
      summary: record.summary,
      psychological_manipulation: record.psychological_manipulation,
      url_analysis: record.url_analysis,
      actionable_checklist: record.actionable_checklist,
      rag_references: record.rag_references,
      original_content: payload.content,
      input_type: payload.type,
      scanned_at: scannedAtDisplay,
    };
  }

  async scanImage(
    file: { originalname: string; mimetype: string; buffer: Buffer },
    userId: string,
    context?: string,
    ipMasked?: string,
  ) {
    const aiResult = await this.aiBridge.analyzeScamImage(
      file.buffer,
      file.originalname,
      file.mimetype,
      context,
    );

    const rawExtracted = aiResult.extracted_text || `Tệp đính kèm: ${file.originalname}`;
    const masked = maskPiiText(rawExtracted);
    if (masked.maskedCount > 0) {
      await this.privacyService.recordAudit(
        userId,
        'PII_MASK',
        `Tự động che ${masked.maskedCount} thông tin nhạy cảm đọc từ tệp "${file.originalname}"`,
        ipMasked,
      );
    }

    const scannedAtDisplay = new Date().toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    let scanId = `scam_img_${randomUUID().slice(0, 8)}`;

    if (this.scamRepo) {
      const scanRecord = this.scamRepo.create({
        user_id: userId,
        input_type: 'IMAGE',
        original_content_masked: masked.maskedText,
        risk_score: aiResult.risk_score,
        risk_level: aiResult.risk_level,
        summary: aiResult.summary,
        manipulation_tactics: aiResult.psychological_manipulation || [],
        xai_explanation: aiResult,
        actionable_checklist: aiResult.actionable_checklist || [],
      });
      const saved = await this.scamRepo.save(scanRecord);
      scanId = saved.id;
    }

    const record: StoredScamScan = {
      scan_id: scanId,
      user_id: userId,
      input_type: 'IMAGE',
      original_content_masked: masked.maskedText,
      risk_score: aiResult.risk_score,
      risk_level: aiResult.risk_level,
      summary: aiResult.summary,
      psychological_manipulation: aiResult.psychological_manipulation || [],
      url_analysis: aiResult.url_analysis ?? null,
      actionable_checklist: aiResult.actionable_checklist || [],
      rag_references: aiResult.rag_references || [],
      scanned_at: scannedAtDisplay,
    };
    this.memoryStore.scamScans.unshift(record);
    await this.privacyService.recordAudit(
      userId,
      'SCAN',
      `Quét tệp "${file.originalname}" — Mức rủi ro: ${record.risk_level} (${record.risk_score}/100)`,
      ipMasked,
    );

    return {
      scan_id: scanId,
      risk_score: record.risk_score,
      risk_level: record.risk_level,
      summary: record.summary,
      psychological_manipulation: record.psychological_manipulation,
      url_analysis: record.url_analysis,
      actionable_checklist: record.actionable_checklist,
      rag_references: record.rag_references,
      original_content: masked.maskedText,
      input_type: 'IMAGE',
      scanned_at: scannedAtDisplay,
    };
  }

  async findAll(userId: string, page = 1, limit = 20) {
    const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
    const safePage = Math.max(Number(page) || 1, 1);

    if (this.scamRepo) {
      const rows = await this.scamRepo.find({
        where: { user_id: userId },
        order: { scanned_at: 'DESC' },
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
      });
      return rows.map((r) => ({
        scan_id: r.id,
        user_id: r.user_id,
        input_type: r.input_type,
        original_content_masked: r.original_content_masked,
        risk_score: r.risk_score,
        risk_level: r.risk_level,
        summary: r.summary,
        psychological_manipulation: r.manipulation_tactics || [],
        url_analysis: r.xai_explanation?.url_analysis ?? null,
        actionable_checklist: r.actionable_checklist || [],
        rag_references: r.xai_explanation?.rag_references || [],
        scanned_at: r.scanned_at?.toISOString(),
      }));
    }

    const filtered = this.memoryStore.scamScans.filter((s) => s.user_id === userId);
    const start = (safePage - 1) * safeLimit;
    return filtered.slice(start, start + safeLimit);
  }
}
