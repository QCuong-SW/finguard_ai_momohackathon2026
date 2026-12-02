import { Injectable, NotFoundException, Optional } from '@nestjs/common';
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

@Injectable()
export class FinanceService {
  // Base đã tiêu đầu tháng trong mock (để các giao dịch mới cộng dồn chính xác)
  private readonly baseSpentSeed = 7_200_000;
  private addedSpentDelta = 0;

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

  async getTransactions(userId?: string) {
    if (this.txRepo) {
      const rows = userId
        ? await this.txRepo.find({ where: { user_id: userId }, order: { transaction_time: 'DESC' } })
        : await this.txRepo.find({ order: { transaction_time: 'DESC' }, take: 50 });
      if (rows.length > 0) {
        return rows.map((r) => ({
          id: r.id,
          amount: Number(r.amount),
          category: r.category,
          recipient: r.recipient || 'Không rõ',
          timestamp: r.transaction_time?.toISOString() || new Date().toISOString(),
          is_anomaly: r.is_anomaly,
          anomaly_reason: r.anomaly_reason,
          status: r.is_anomaly ? 'PENDING_REVIEW' : 'VERIFIED',
        }));
      }
    }
    return this.memoryStore.transactions;
  }

  async addTransaction(dto: CreateTransactionDto) {
    const persona = this.memoryStore.persona;
    const hour = new Date().getHours();
    const sameRecipientCount = this.memoryStore.transactions.filter(
      (t) => t.recipient.toLowerCase() === dto.recipient.toLowerCase(),
    ).length;

    let isAnomaly = false;
    let anomalyReason: string | null = null;

    if (dto.amount >= persona.safe_spending_limit) {
      isAnomaly = true;
      anomalyReason = `Số tiền ${dto.amount.toLocaleString('vi-VN')}đ vượt ngưỡng an toàn ${persona.safe_spending_limit.toLocaleString('vi-VN')}đ/giao dịch của hồ sơ cá nhân.`;
    } else if (hour < 5 && dto.amount >= 2_000_000) {
      isAnomaly = true;
      anomalyReason = `Giao dịch số tiền lớn phát sinh vào khung giờ đêm muộn (${hour}:00), lệch chuẩn lịch sử sinh hoạt.`;
    } else if (sameRecipientCount >= 2 && dto.amount <= 200_000) {
      isAnomaly = true;
      anomalyReason = 'Phát hiện giao dịch lặp lại nhiều lần với số tiền nhỏ cố định tới cùng một đơn vị nhận.';
    }

    let id = `tx_${randomUUID().slice(0, 6)}`;
    const nowIso = new Date().toISOString();

    if (this.txRepo) {
      const tx = this.txRepo.create({
        user_id: dto.user_id || null,
        amount: dto.amount,
        category: dto.category,
        recipient: dto.recipient,
        description: dto.description || '',
        is_anomaly: isAnomaly,
        anomaly_reason: anomalyReason || undefined,
      });
      const saved = await this.txRepo.save(tx);
      id = saved.id;
    }

    const item: StoredTransaction = {
      id,
      user_id: dto.user_id || null,
      amount: dto.amount,
      category: dto.category,
      recipient: dto.recipient,
      description: dto.description || null,
      timestamp: nowIso,
      is_anomaly: isAnomaly,
      anomaly_reason: anomalyReason,
      status: isAnomaly ? 'PENDING_REVIEW' : 'VERIFIED',
    };

    this.memoryStore.transactions.unshift(item);
    this.addedSpentDelta += dto.amount;
    this.memoryStore.persona.balance = Math.max(0, this.memoryStore.persona.balance - dto.amount);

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

  async updateTransactionStatus(id: string, dto: UpdateTransactionStatusDto) {
    const target = this.memoryStore.transactions.find((t) => t.id === id);
    if (!target) {
      throw new NotFoundException(`Không tìm thấy giao dịch ${id}`);
    }
    target.status = dto.status;
    if (dto.status === 'VERIFIED') {
      target.is_anomaly = false;
    }
    return target;
  }

  async getAnomalies(userId?: string) {
    const recentTransactions = await this.getTransactions(userId);
    const persona = this.memoryStore.persona;
    const monthlyBudget = persona.monthly_budget || 10_000_000;
    const spentThisMonth = this.baseSpentSeed + this.addedSpentDelta;
    const budgetSpentPercent = Math.round((spentThisMonth / monthlyBudget) * 100);
    const daysPassedPercent = 40; // Tương ứng ngày 12/30 theo kịch bản demo

    let burnStatus: 'ON_TRACK' | 'FAST_BURN_WARNING' | 'OVER_BUDGET' = 'ON_TRACK';
    let burnMessage = `Tốc độ chi tiêu đang ổn định (${budgetSpentPercent}% ngân sách tháng).`;

    if (budgetSpentPercent >= 100) {
      burnStatus = 'OVER_BUDGET';
      burnMessage = `Cảnh báo đỏ: Bạn đã vượt ngân sách tháng (${budgetSpentPercent}%)!`;
    } else if (budgetSpentPercent - daysPassedPercent >= 20) {
      burnStatus = 'FAST_BURN_WARNING';
      burnMessage = `Bạn đã tiêu hết ${budgetSpentPercent}% ngân sách tháng dù mới qua 12 ngày!`;
    }

    const anomalyCount = recentTransactions.filter(
      (t) => t.is_anomaly && t.status !== 'VERIFIED',
    ).length;

    return {
      period: 'LAST_30_DAYS',
      anomaly_count: anomalyCount,
      balance: persona.balance,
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

  async getAdvisorDecision(body: AdvisorDecisionDto) {
    let personaPayload: any = {
      monthly_income: this.memoryStore.persona.monthly_income,
      safe_spending_limit: this.memoryStore.persona.safe_spending_limit,
      risk_appetite: this.memoryStore.persona.risk_appetite,
      emergency_fund: this.memoryStore.persona.emergency_fund,
      balance: this.memoryStore.persona.balance,
    };

    if (this.personaRepo) {
      const dbPersona = await this.personaRepo.findOne({ where: {} });
      if (dbPersona) {
        personaPayload = {
          monthly_income: Number(dbPersona.monthly_income),
          safe_spending_limit: Number(dbPersona.safe_spending_limit),
          risk_appetite: dbPersona.risk_appetite,
          emergency_fund_months: dbPersona.emergency_fund_months,
        };
      }
    }

    return this.aiBridge.getAdvice(body, personaPayload);
  }
}
