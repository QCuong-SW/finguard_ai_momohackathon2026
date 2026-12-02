import { Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { UserDocument } from './entities/user-document.entity';
import { AiBridgeService } from '../ai-bridge/ai-bridge.service';
import { MemoryStoreService, StoredDocument } from '../../common/storage/memory-store.service';
import { maskPiiText } from '../../common/utils/pii-sanitizer.util';
import { AnalyzeDocumentDto, RagChatDto } from './dto/rag.dto';

@Injectable()
export class RagService {
  constructor(
    @Optional()
    @InjectRepository(UserDocument)
    private readonly docRepo: Repository<UserDocument> | null,
    private readonly aiBridge: AiBridgeService,
    private readonly memoryStore: MemoryStoreService,
  ) {}

  async analyze(body: AnalyzeDocumentDto) {
    const aiResult = await this.aiBridge.analyzeDocument(body.doc_name, body.text || '');

    let documentId = `doc_${randomUUID().slice(0, 8)}`;

    if (this.docRepo) {
      const doc = this.docRepo.create({
        user_id: body.user_id || null,
        doc_name: aiResult.document_name,
        doc_type: aiResult.doc_type,
        risk_rating: aiResult.risk_rating,
        summary: aiResult.summary,
        hidden_traps: aiResult.hidden_traps,
        suggested_questions: aiResult.suggested_questions,
      });
      const saved = await this.docRepo.save(doc);
      documentId = saved.id;
    }

    const storedDoc: StoredDocument = {
      document_id: documentId,
      user_id: body.user_id || null,
      document_name: aiResult.document_name,
      doc_type: aiResult.doc_type,
      risk_rating: aiResult.risk_rating,
      summary: aiResult.summary,
      hidden_traps: aiResult.hidden_traps,
      suggested_questions: aiResult.suggested_questions,
      raw_text: body.text || aiResult.summary,
      uploaded_at: new Date().toISOString(),
    };
    this.memoryStore.documents.unshift(storedDoc);

    this.memoryStore.addAuditLog(
      'SCAN',
      `Phân tích hợp đồng RAG "${storedDoc.document_name}" — Đánh giá: ${storedDoc.risk_rating}`,
    );

    return {
      document_id: storedDoc.document_id,
      document_name: storedDoc.document_name,
      doc_type: storedDoc.doc_type,
      file_category: 'text',
      unit_summary: '',
      risk_rating: storedDoc.risk_rating,
      summary: storedDoc.summary,
      hidden_traps: storedDoc.hidden_traps,
      suggested_questions: storedDoc.suggested_questions,
    };
  }

  async analyzeUploadedFile(file: {
    originalname: string;
    mimetype: string;
    buffer: Buffer;
  }) {
    const aiResult = await this.aiBridge.analyzeDocumentFile(
      file.buffer,
      file.originalname,
      file.mimetype,
    );

    const maskedText = maskPiiText(aiResult.extracted_text || aiResult.summary || '');
    const documentId = `doc_${randomUUID().slice(0, 8)}`;

    const storedDoc: StoredDocument = {
      document_id: documentId,
      user_id: null,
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

    this.memoryStore.addAuditLog(
      'SCAN',
      `Kiểm tra tệp hợp đồng "${storedDoc.document_name}" — Mức rủi ro: ${storedDoc.risk_rating}`,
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

  async chat(body: RagChatDto) {
    let contextText = (body.document_text || '').trim();
    if (!contextText) {
      const matched = this.memoryStore.documents.find(
        (d) =>
          (body.document_id && d.document_id === body.document_id) ||
          d.document_name.toLowerCase() === body.doc_name.toLowerCase(),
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

  async findAll() {
    if (this.docRepo) {
      return this.docRepo.find({ order: { uploaded_at: 'DESC' } });
    }
    return this.memoryStore.documents;
  }
}
