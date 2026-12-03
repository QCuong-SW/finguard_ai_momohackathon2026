import { Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { UserDocument } from './entities/user-document.entity';
import { AiBridgeService } from '../ai-bridge/ai-bridge.service';
import { PrivacyService } from '../privacy/privacy.service';
import { MemoryStoreService, StoredDocument } from '../../common/storage/memory-store.service';
import { maskPiiText } from '../../common/utils/pii-sanitizer.util';
import { AnalyzeDocumentDto, RagChatDto } from './dto/rag.dto';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class RagService {
  constructor(
    @Optional()
    @InjectRepository(UserDocument)
    private readonly docRepo: Repository<UserDocument> | null,
    private readonly aiBridge: AiBridgeService,
    private readonly memoryStore: MemoryStoreService,
    private readonly privacyService: PrivacyService,
  ) {}

  async analyze(body: AnalyzeDocumentDto, userId: string) {
    const aiResult = await this.aiBridge.analyzeDocument(body.doc_name, body.text || '');
    const maskedText = maskPiiText(body.text || aiResult.summary || '');

    let documentId = `doc_${randomUUID().slice(0, 8)}`;

    if (this.docRepo) {
      const doc = this.docRepo.create({
        user_id: userId,
        doc_name: aiResult.document_name,
        doc_type: aiResult.doc_type,
        file_category: 'TEXT',
        unit_summary: '',
        risk_rating: aiResult.risk_rating,
        summary: aiResult.summary,
        raw_text_masked: maskedText.maskedText,
        hidden_traps: aiResult.hidden_traps,
        suggested_questions: aiResult.suggested_questions,
      });
      const saved = await this.docRepo.save(doc);
      documentId = saved.id;
    }

    const storedDoc: StoredDocument = {
      document_id: documentId,
      user_id: userId,
      document_name: aiResult.document_name,
      doc_type: aiResult.doc_type,
      risk_rating: aiResult.risk_rating,
      summary: aiResult.summary,
      hidden_traps: aiResult.hidden_traps,
      suggested_questions: aiResult.suggested_questions,
      raw_text: maskedText.maskedText,
      uploaded_at: new Date().toISOString(),
    };
    this.memoryStore.documents.unshift(storedDoc);

    await this.privacyService.recordAudit(
      userId,
      'SCAN',
      `Phân tích hợp đồng "${storedDoc.document_name}" — Đánh giá: ${storedDoc.risk_rating}`,
    );

    return {
      document_id: storedDoc.document_id,
      document_name: storedDoc.document_name,
      doc_type: storedDoc.doc_type,
      file_category: 'TEXT',
      unit_summary: '',
      risk_rating: storedDoc.risk_rating,
      summary: storedDoc.summary,
      hidden_traps: storedDoc.hidden_traps,
      suggested_questions: storedDoc.suggested_questions,
    };
  }

  async analyzeUploadedFile(
    file: { originalname: string; mimetype: string; buffer: Buffer },
    userId: string,
  ) {
    const aiResult = await this.aiBridge.analyzeDocumentFile(
      file.buffer,
      file.originalname,
      file.mimetype,
    );

    const maskedText = maskPiiText(aiResult.extracted_text || aiResult.summary || '');
    let documentId = `doc_${randomUUID().slice(0, 8)}`;

    if (this.docRepo) {
      const doc = this.docRepo.create({
        user_id: userId,
        doc_name: aiResult.document_name,
        doc_type: aiResult.doc_type,
        file_category: aiResult.file_category || 'UNKNOWN',
        unit_summary: aiResult.unit_summary || '',
        risk_rating: aiResult.risk_rating,
        summary: aiResult.summary,
        raw_text_masked: maskedText.maskedText,
        hidden_traps: aiResult.hidden_traps,
        suggested_questions: aiResult.suggested_questions,
      });
      const saved = await this.docRepo.save(doc);
      documentId = saved.id;
    }

    const storedDoc: StoredDocument = {
      document_id: documentId,
      user_id: userId,
      document_name: aiResult.document_name,
      doc_type: aiResult.doc_type,
      risk_rating: aiResult.risk_rating,
      summary: aiResult.summary,
      hidden_traps: aiResult.hidden_traps,
      suggested_questions: aiResult.suggested_questions,
      raw_text: maskedText.maskedText,
      uploaded_at: new Date().toISOString(),
    };
    this.memoryStore.documents.unshift(storedDoc);

    await this.privacyService.recordAudit(
      userId,
      'SCAN',
      `Kiểm tra tệp tài liệu "${storedDoc.document_name}" (${aiResult.file_category || 'FILE'}) — Mức rủi ro: ${storedDoc.risk_rating}`,
    );

    return {
      document_id: storedDoc.document_id,
      document_name: storedDoc.document_name,
      doc_type: storedDoc.doc_type,
      file_category: aiResult.file_category,
      unit_summary: aiResult.unit_summary,
      risk_rating: storedDoc.risk_rating,
      summary: storedDoc.summary,
      hidden_traps: storedDoc.hidden_traps,
      suggested_questions: storedDoc.suggested_questions,
    };
  }

  async chat(body: RagChatDto, userId: string) {
    let contextText = (body.document_text || '').trim();
    if (!contextText && this.docRepo) {
      let dbDoc: UserDocument | null = null;
      if (body.document_id && UUID_RE.test(body.document_id)) {
        dbDoc = await this.docRepo.findOne({
          where: { id: body.document_id, user_id: userId },
        });
      }
      if (!dbDoc) {
        dbDoc = await this.docRepo.findOne({
          where: { doc_name: body.doc_name, user_id: userId },
          order: { uploaded_at: 'DESC' },
        });
      }
      if (dbDoc) {
        const trapContext = (dbDoc.hidden_traps || [])
          .map((t: any) => `${t.category}: ${t.clause_snippet} (${t.trap_warning})`)
          .join('\n');
        contextText = `${dbDoc.raw_text_masked || dbDoc.summary || ''}\n${trapContext}`;
      }
    }

    if (!contextText) {
      const matched = this.memoryStore.documents.find(
        (d) =>
          d.user_id === userId &&
          ((body.document_id && d.document_id === body.document_id) ||
            d.document_name.toLowerCase() === body.doc_name.toLowerCase()),
      );
      if (matched) {
        const trapContext = matched.hidden_traps
          .map((t: any) => `${t.category}: ${t.clause_snippet} (${t.trap_warning})`)
          .join('\n');
        contextText = `${matched.raw_text || matched.summary}\n${trapContext}`;
      }
    }

    return this.aiBridge.chatWithDocument(
      body.doc_name,
      contextText || `Tài liệu ${body.doc_name}`,
      body.question,
    );
  }

  async findAll(userId: string, page = 1, limit = 20) {
    const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
    const safePage = Math.max(Number(page) || 1, 1);

    if (this.docRepo) {
      const rows = await this.docRepo.find({
        where: { user_id: userId },
        order: { uploaded_at: 'DESC' },
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
      });
      return rows.map((r) => ({
        document_id: r.id,
        user_id: r.user_id,
        document_name: r.doc_name,
        doc_type: r.doc_type,
        file_category: r.file_category || 'TEXT',
        unit_summary: r.unit_summary || '',
        risk_rating: r.risk_rating,
        summary: r.summary,
        hidden_traps: r.hidden_traps || [],
        suggested_questions: r.suggested_questions || [],
        uploaded_at: r.uploaded_at?.toISOString(),
      }));
    }

    const filtered = this.memoryStore.documents.filter((d) => d.user_id === userId);
    const start = (safePage - 1) * safeLimit;
    return filtered.slice(start, start + safeLimit);
  }
}
