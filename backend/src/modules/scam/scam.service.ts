import { Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { ScamScan } from './entities/scam-scan.entity';
import { AiBridgeService } from '../ai-bridge/ai-bridge.service';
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
  ) {}

  async scan(
    payload: ScanContentDto,
    meta?: { piiMaskedCount?: number; ipMasked?: string },
  ) {
    // 1. Ghi audit log nếu Middleware vừa che PII nhạy cảm
    if (meta?.piiMaskedCount && meta.piiMaskedCount > 0) {
      this.memoryStore.addAuditLog(
        'PII_MASK',
        `Tự động che ${meta.piiMaskedCount} trường thông tin nhạy cảm trước khi gửi AI phân tích`,
        meta.ipMasked,
      );
    }

    // 2. Gửi sang AI Engine phân tích (có RAG NCSC + URL heuristics)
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

    // 3. Lưu vào PostgreSQL nếu đang bật STORAGE_MODE=postgres
    if (this.scamRepo) {
      const scanRecord = this.scamRepo.create({
        user_id: payload.user_id || null,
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

    // 4. Lưu vào MemoryStore & Audit Log
    const record: StoredScamScan = {
      scan_id: scanId,
      user_id: payload.user_id || null,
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

    this.memoryStore.addAuditLog(
      'SCAN',
      `Hoàn tất phân tích XAI (${payload.type}) — Mức rủi ro: ${aiResult.risk_level} (${aiResult.risk_score}/100)`,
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
    context?: string,
    ipMasked?: string,
  ) {
    const aiResult = await this.aiBridge.analyzeScamImage(
      file.buffer,
      file.originalname,
      file.mimetype,
      context,
    );

    const rawExtracted = aiResult.extracted_text || `Ảnh chụp: ${file.originalname}`;
    const masked = maskPiiText(rawExtracted);
    if (masked.maskedCount > 0) {
      this.memoryStore.addAuditLog(
        'PII_MASK',
        `Tự động che ${masked.maskedCount} thông tin nhạy cảm đọc từ ảnh chụp`,
        ipMasked,
      );
    }

    const scannedAtDisplay = new Date().toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const scanId = `scam_img_${randomUUID().slice(0, 8)}`;

    const record: StoredScamScan = {
      scan_id: scanId,
      user_id: null,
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
    this.memoryStore.addAuditLog(
      'SCAN',
      `Quét ảnh chụp "${file.originalname}" — Mức rủi ro: ${record.risk_level} (${record.risk_score}/100)`,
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

  async findAll() {
    if (this.scamRepo) {
      return this.scamRepo.find({ order: { scanned_at: 'DESC' }, take: 20 });
    }
    return this.memoryStore.scamScans.slice(0, 20);
  }
}
