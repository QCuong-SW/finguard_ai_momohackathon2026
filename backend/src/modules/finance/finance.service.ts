import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { Transaction } from './entities/transaction.entity';
import { UserPersona } from '../users/entities/user-persona.entity';
import { AiBridgeService } from '../ai-bridge/ai-bridge.service';
import { MemoryStoreService, StoredTransaction } from '../../common/storage/memory-store.service';
import {
  AdvisorDecisionDto,
  CreateTransactionDto,
  UpdateTransactionStatusDto,
} from './dto/finance.dto';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class FinanceService {
  constructor(
    @Optional()
    @InjectRepository(Transaction)
    private readonly txRepo: Repository<Transaction> | null,
    @Optional()
    @InjectRepository(UserPersona)
    private readonly personaRepo: Repository<UserPersona> | null,
    private readonly aiBridge: AiBridgeService,
    private readonly memoryStore: MemoryStoreService,
  ) {}

  async getTransactions(userId: string, page = 1, limit = 50) {
    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
    const safePage = Math.max(Number(page) || 1, 1);

    if (this.txRepo) {
      const rows = await this.txRepo.find({
        where: { user_id: userId },
        order: { transaction_time: 'DESC' },
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
      });
      return rows.map((r) => ({
        id: r.id,
        amount: Number(r.amount),
        category: r.category,
        recipient: r.recipient || 'Không rõ',
        timestamp: r.transaction_time?.toISOString() || new Date().toISOString(),
        is_anomaly: r.is_anomaly,
        anomaly_reason: r.anomaly_reason || null,
        status: (r.status as 'PENDING_REVIEW' | 'VERIFIED' | 'REPORTED') || (r.is_anomaly ? 'PENDING_REVIEW' : 'VERIFIED'),
      }));
    }

    const filtered = this.memoryStore.transactions.filter((t) => t.user_id === userId);
    const start = (safePage - 1) * safeLimit;
    return filtered.slice(start, start + safeLimit);
  }

  private getRiskPolicy(riskAppetite: string) {
    if (riskAppetite === 'LOW') {
      return {
        budgetRatio: 0.6,
        burnPaceThreshold: 10,
        lateNightLimit: 1_000_000,
        repeatSmallThreshold: 1,
      };
    }
    if (riskAppetite === 'HIGH') {
      return {
        budgetRatio: 0.8,
        burnPaceThreshold: 30,
        lateNightLimit: 3_500_000,
        repeatSmallThreshold: 3,
      };
    }
    return {
      budgetRatio: 0.7,
      burnPaceThreshold: 20,
      lateNightLimit: 2_000_000,
      repeatSmallThreshold: 2,
    };
  }

  private async resolveSafeSpendingLimit(userId: string): Promise<{
    monthlyIncome: number;
    monthlyBudget: number;
    safeSpendingLimit: number;
    riskAppetite: string;
    emergencyFundMonths: number;
    balance: number;
    policy: {
      budgetRatio: number;
      burnPaceThreshold: number;
      lateNightLimit: number;
      repeatSmallThreshold: number;
    };
  }> {
    if (this.personaRepo) {
      const dbPersona = await this.personaRepo.findOne({ where: { user_id: userId } });
      if (dbPersona) {
        const monthlyIncome = Number(dbPersona.monthly_income || 15_000_000);
        const safeSpendingLimit = Number(dbPersona.safe_spending_limit || 5_000_000);
        const riskAppetite = dbPersona.risk_appetite || 'MODERATE';
        const policy = this.getRiskPolicy(riskAppetite);
        const monthlyBudget = Math.max(Math.round(monthlyIncome * policy.budgetRatio), 1_000_000);
        return {
          monthlyIncome,
          monthlyBudget,
          safeSpendingLimit,
          riskAppetite,
          emergencyFundMonths: Number(dbPersona.emergency_fund_months || 3),
          balance: monthlyIncome,
          policy,
        };
      }
    }

    const p = this.memoryStore.getPersonaForUser(userId);
    const riskAppetite = p.risk_appetite || 'MODERATE';
    const policy = this.getRiskPolicy(riskAppetite);
    return {
      monthlyIncome: p.monthly_income,
      monthlyBudget: Math.max(Math.round(p.monthly_income * policy.budgetRatio), 1_000_000),
      safeSpendingLimit: p.safe_spending_limit,
      riskAppetite,
      emergencyFundMonths: Math.max(1, Math.round(p.emergency_fund / Math.max(1, p.monthly_income * 0.5))),
      balance: p.balance,
      policy,
    };
  }

  async addTransaction(dto: CreateTransactionDto, userId: string) {
    const persona = await this.resolveSafeSpendingLimit(userId);
    const hour = new Date().getHours();

    let sameRecipientCount = 0;
    if (this.txRepo) {
      sameRecipientCount = await this.txRepo
        .createQueryBuilder('tx')
        .where('tx.user_id = :userId', { userId })
        .andWhere('LOWER(tx.recipient) = LOWER(:recipient)', { recipient: dto.recipient })
        .getCount();
    } else {
      sameRecipientCount = this.memoryStore.transactions.filter(
        (t) => t.user_id === userId && t.recipient.toLowerCase() === dto.recipient.toLowerCase(),
      ).length;
    }

    let isAnomaly = false;
    let anomalyReason: string | null = null;

    if (dto.amount >= persona.safeSpendingLimit && persona.safeSpendingLimit > 0) {
      isAnomaly = true;
      anomalyReason = `Số tiền ${dto.amount.toLocaleString('vi-VN')}đ vượt ngưỡng an toàn ${persona.safeSpendingLimit.toLocaleString('vi-VN')}đ/giao dịch của hồ sơ cá nhân.`;
    } else if (hour < 5 && dto.amount >= persona.policy.lateNightLimit) {
      isAnomaly = true;
      anomalyReason = `Giao dịch đêm muộn (${hour}:00) từ ${persona.policy.lateNightLimit.toLocaleString('vi-VN')}đ trở lên theo chế độ bảo vệ của bạn.`;
    } else if (sameRecipientCount >= persona.policy.repeatSmallThreshold && dto.amount <= 200_000) {
      isAnomaly = true;
      anomalyReason = 'Phát hiện giao dịch lặp lại nhiều lần với số tiền nhỏ cố định tới cùng một đơn vị nhận.';
    }

    const status: 'PENDING_REVIEW' | 'VERIFIED' = isAnomaly ? 'PENDING_REVIEW' : 'VERIFIED';
    let id = `tx_${randomUUID().slice(0, 6)}`;
    const nowIso = new Date().toISOString();

    if (this.txRepo) {
      const tx = this.txRepo.create({
        user_id: userId,
        amount: dto.amount,
        category: dto.category,
        recipient: dto.recipient,
        description: dto.description || '',
        is_anomaly: isAnomaly,
        anomaly_reason: anomalyReason || undefined,
        status,
      });
      const saved = await this.txRepo.save(tx);
      id = saved.id;
    }

    const item: StoredTransaction = {
      id,
      user_id: userId,
      amount: dto.amount,
      category: dto.category,
      recipient: dto.recipient,
      description: dto.description || null,
      timestamp: nowIso,
      is_anomaly: isAnomaly,
      anomaly_reason: anomalyReason,
      status,
    };

    this.memoryStore.transactions.unshift(item);
    const memPersona = this.memoryStore.getPersonaForUser(userId);
    memPersona.balance = Math.max(0, memPersona.balance - dto.amount);

    return {
      id: item.id,
      amount: item.amount,
      category: item.category,
      recipient: item.recipient,
      timestamp: item.timestamp,
      is_anomaly: item.is_anomaly,
      anomaly_reason: item.anomaly_reason,
      status: item.status,
    };
  }

  async importStatement(
    file: { originalname: string; mimetype: string; buffer: Buffer },
    userId: string,
  ) {
    const ext = (file.originalname || '').toLowerCase();
    if (!ext.endsWith('.csv') && !ext.endsWith('.tsv') && !ext.endsWith('.txt')) {
      throw new BadRequestException('Hiện hỗ trợ nhập sao kê định dạng .csv hoặc .tsv.');
    }

    const raw = file.buffer.toString('utf-8').replace(/^\uFEFF/, '');
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      throw new BadRequestException('Tệp sao kê cần ít nhất 1 dòng tiêu đề và 1 dòng giao dịch.');
    }

    const header = lines[0];
    const sep = header.includes('\t') ? '\t' : header.includes(';') ? ';' : ',';
    const cols = header.split(sep).map((c) => c.trim().toLowerCase());

    const amountIdx = cols.findIndex((c) =>
      ['amount', 'so_tien', 'số tiền', 'tien', 'gia_tri', 'debit'].some((k) => c.includes(k)),
    );
    const recipientIdx = cols.findIndex((c) =>
      ['recipient', 'nguoi_nhan', 'người nhận', 'doi_tac', 'merchant', 'mo_ta', 'description', 'noi_dung'].some((k) =>
        c.includes(k),
      ),
    );
    const categoryIdx = cols.findIndex((c) =>
      ['category', 'danh_muc', 'danh mục', 'loai'].some((k) => c.includes(k)),
    );

    if (amountIdx < 0) {
      throw new BadRequestException(
        'Không tìm thấy cột số tiền trong sao kê (hỗ trợ tên cột: amount, so_tien, số tiền, debit).',
      );
    }

    const imported: any[] = [];
    const maxRows = Math.min(lines.length, 201); // tối đa 200 giao dịch/lần
    for (let i = 1; i < maxRows; i++) {
      const cells = lines[i].split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));
      const rawNum = (cells[amountIdx] || '').replace(/[^\d.-]/g, '');
      const amount = Math.abs(Number(rawNum));
      if (!Number.isFinite(amount) || amount <= 0) continue;

      const recipient = (recipientIdx >= 0 ? cells[recipientIdx] : '') || `Giao dịch sao kê #${i}`;
      const category = (categoryIdx >= 0 ? cells[categoryIdx] : '') || 'Chuyển khoản';

      const created = await this.addTransaction(
        { amount, recipient, category, description: `Nhập từ sao kê ${file.originalname}` },
        userId,
      );
      imported.push(created);
    }

    return {
      imported_count: imported.length,
      anomaly_count: imported.filter((t) => t.is_anomaly).length,
      transactions: imported,
    };
  }

  async updateTransactionStatus(
    id: string,
    dto: UpdateTransactionStatusDto,
    userId: string,
  ) {
    if (this.txRepo && UUID_RE.test(id)) {
      const dbRow = await this.txRepo.findOne({ where: { id, user_id: userId } });
      if (!dbRow) {
        throw new NotFoundException(`Không tìm thấy giao dịch ${id}`);
      }
      dbRow.status = dto.status;
      if (dto.status === 'VERIFIED') {
        dbRow.is_anomaly = false;
      }
      const saved = await this.txRepo.save(dbRow);
      return {
        id: saved.id,
        amount: Number(saved.amount),
        category: saved.category,
        recipient: saved.recipient,
        timestamp: saved.transaction_time?.toISOString(),
        is_anomaly: saved.is_anomaly,
        anomaly_reason: saved.anomaly_reason || null,
        status: saved.status,
      };
    }

    const target = this.memoryStore.transactions.find(
      (t) => t.id === id && t.user_id === userId,
    );
    if (!target) {
      throw new NotFoundException(`Không tìm thấy giao dịch ${id}`);
    }
    target.status = dto.status;
    if (dto.status === 'VERIFIED') {
      target.is_anomaly = false;
    }
    return target;
  }

  async getAnomalies(userId: string) {
    const recentTransactions = await this.getTransactions(userId, 1, 50);
    const persona = await this.resolveSafeSpendingLimit(userId);
    const monthlyBudget = persona.monthlyBudget || 10_000_000;

    let spentThisMonth = 0;
    if (this.txRepo) {
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const sumRow = await this.txRepo
        .createQueryBuilder('tx')
        .select('COALESCE(SUM(tx.amount), 0)', 'total')
        .where('tx.user_id = :userId', { userId })
        .andWhere('tx.transaction_time >= :startOfMonth', { startOfMonth })
        .getRawOne();
      spentThisMonth = Number(sumRow?.total || 0);
    } else {
      spentThisMonth = recentTransactions.reduce((sum, t) => sum + Number(t.amount || 0), 0);
    }

    const today = new Date();
    const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    const daysPassedPercent = Math.max(1, Math.min(100, Math.round((today.getDate() / daysInMonth) * 100)));
    const budgetSpentPercent = Math.round((spentThisMonth / Math.max(monthlyBudget, 1)) * 100);

    let burnStatus: 'ON_TRACK' | 'FAST_BURN_WARNING' | 'OVER_BUDGET' = 'ON_TRACK';
    let burnMessage = `Tốc độ chi tiêu đang ổn định (${budgetSpentPercent}% ngân sách tháng).`;

    if (budgetSpentPercent >= 100) {
      burnStatus = 'OVER_BUDGET';
      burnMessage = `Cảnh báo đỏ: Bạn đã vượt ngân sách tháng (${budgetSpentPercent}%)!`;
    } else if (budgetSpentPercent - daysPassedPercent >= persona.policy.burnPaceThreshold) {
      burnStatus = 'FAST_BURN_WARNING';
      burnMessage = `Bạn đã tiêu hết ${budgetSpentPercent}% ngân sách tháng dù mới qua ${today.getDate()}/${daysInMonth} ngày (ngưỡng cảnh báo ${persona.policy.burnPaceThreshold}% theo hồ sơ cá nhân).`;
    }

    const anomalyCount = recentTransactions.filter(
      (t) => t.is_anomaly && t.status !== 'VERIFIED',
    ).length;

    return {
      period: 'LAST_30_DAYS',
      anomaly_count: anomalyCount,
      balance: Math.max(0, persona.balance - (this.txRepo ? spentThisMonth : 0)),
      monthly_budget: monthlyBudget,
      spent_this_month: spentThisMonth,
      burn_rate: {
        days_passed_percent: daysPassedPercent,
        budget_spent_percent: budgetSpentPercent,
        status: burnStatus,
        message: burnMessage,
      },
      recent_transactions: recentTransactions,
    };
  }

  async getAdvisorDecision(body: AdvisorDecisionDto, userId: string) {
    const persona = await this.resolveSafeSpendingLimit(userId);
    return this.aiBridge.getAdvice(body, {
      monthly_income: persona.monthlyIncome,
      safe_spending_limit: persona.safeSpendingLimit,
      risk_appetite: persona.riskAppetite,
      emergency_fund_months: persona.emergencyFundMonths,
      balance: persona.balance,
    });
  }
}
