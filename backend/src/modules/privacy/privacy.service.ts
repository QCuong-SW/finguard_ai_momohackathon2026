import { Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AuditLog } from './entities/audit-log.entity';
import { ScamScan } from '../scam/entities/scam-scan.entity';
import { UserDocument } from '../rag/entities/user-document.entity';
import { IncidentReport } from '../incidents/entities/incident-report.entity';
import { Transaction } from '../finance/entities/transaction.entity';
import { MemoryStoreService, StoredAuditLog } from '../../common/storage/memory-store.service';
import { maskPiiText } from '../../common/utils/pii-sanitizer.util';

@Injectable()
export class PrivacyService {
  constructor(
    @Optional()
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog> | null,
    @Optional()
    private readonly dataSource: DataSource | null,
    private readonly memoryStore: MemoryStoreService,
  ) {}

  async recordAudit(
    userId: string | null,
    action: StoredAuditLog['action'],
    detail: string,
    ipMasked = '14.161.***.42',
    metadata: Record<string, any> = {},
  ) {
    if (this.auditRepo) {
      const row = this.auditRepo.create({
        user_id: userId,
        action,
        detail,
        ip_address_masked: ipMasked,
        metadata,
      });
      await this.auditRepo.save(row);
    }
    return this.memoryStore.addAuditLog(action, detail, ipMasked, userId);
  }

  async getAuditLogs(userId: string, page = 1, limit = 25) {
    const safeLimit = Math.min(Math.max(Number(limit) || 25, 1), 100);
    const safePage = Math.max(Number(page) || 1, 1);

    if (this.auditRepo) {
      const rows = await this.auditRepo.find({
        where: { user_id: userId },
        order: { created_at: 'DESC' },
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
      });
      return rows.map((r) => ({
        id: r.id,
        action: r.action,
        detail: r.detail,
        ip_address_masked: r.ip_address_masked || '14.161.***.42',
        created_at: r.created_at.toLocaleString('vi-VN', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
      }));
    }

    const filtered = this.memoryStore.auditLogs.filter((l) => l.user_id === userId);
    const start = (safePage - 1) * safeLimit;
    return filtered.slice(start, start + safeLimit);
  }

  async testPii(userId: string, text: string, ipMasked: string) {
    const result = maskPiiText(text);
    if (result.maskedCount > 0) {
      await this.recordAudit(
        userId,
        'PII_MASK',
        `Kiểm thử PII Sanitizer: đã che ${result.maskedCount} trường (${result.maskedTypes.join(', ')})`,
        ipMasked,
      );
    }
    return {
      masked_text: result.maskedText,
      masked_count: result.maskedCount,
      masked_types: result.maskedTypes,
    };
  }

  async deleteMyData(userId: string, ipMasked: string) {
    let deletedScans = 0;
    let deletedDocuments = 0;
    let deletedIncidents = 0;
    let deletedTransactions = 0;

    if (this.dataSource && this.auditRepo) {
      await this.dataSource.transaction(async (manager) => {
        const scansRes = await manager.delete(ScamScan, { user_id: userId });
        const docsRes = await manager.delete(UserDocument, { user_id: userId });
        const incRes = await manager.delete(IncidentReport, { user_id: userId });
        const txRes = await manager.delete(Transaction, { user_id: userId });

        deletedScans = scansRes.affected || 0;
        deletedDocuments = docsRes.affected || 0;
        deletedIncidents = incRes.affected || 0;
        deletedTransactions = txRes.affected || 0;

        await manager.save(
          AuditLog,
          manager.create(AuditLog, {
            user_id: userId,
            action: 'DATA_DELETE',
            detail: `Người dùng xóa toàn bộ dữ liệu cá nhân (${deletedScans} lượt quét, ${deletedDocuments} tài liệu, ${deletedIncidents} hồ sơ sự cố, ${deletedTransactions} giao dịch)`,
            ip_address_masked: ipMasked,
            metadata: {
              deleted_scans: deletedScans,
              deleted_documents: deletedDocuments,
              deleted_incidents: deletedIncidents,
              deleted_transactions: deletedTransactions,
            },
          }),
        );
      });

      this.memoryStore.clearUserData(userId);
      return {
        status: 'DELETED',
        message: 'Đã xóa toàn bộ lịch sử quét, tài liệu phân tích, giao dịch và hồ sơ sự cố khỏi cơ sở dữ liệu.',
        deleted_scans: deletedScans,
        deleted_documents: deletedDocuments,
        deleted_incidents: deletedIncidents,
        deleted_transactions: deletedTransactions,
      };
    }

    const summary = this.memoryStore.clearUserData(userId);
    return {
      status: 'DELETED',
      message: 'Đã xóa toàn bộ lịch sử quét, tài liệu phân tích, giao dịch và hồ sơ sự cố khỏi hệ thống.',
      ...summary,
    };
  }
}
