import { Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { UserPersona } from './entities/user-persona.entity';
import { MemoryStoreService } from '../../common/storage/memory-store.service';
import { UpdatePersonaDto } from './dto/update-persona.dto';

const RISK_LABELS: Record<string, string> = {
  LOW: 'An toàn tối đa',
  MODERATE: 'Thận trọng vừa phải',
  HIGH: 'Chủ động tăng trưởng',
};

@Injectable()
export class UsersService {
  constructor(
    @Optional()
    @InjectRepository(User)
    private readonly userRepo: Repository<User> | null,
    @Optional()
    @InjectRepository(UserPersona)
    private readonly personaRepo: Repository<UserPersona> | null,
    private readonly memoryStore: MemoryStoreService,
  ) {}

  async getPersona(userId: string) {
    if (this.userRepo && this.personaRepo) {
      const user = await this.userRepo.findOne({ where: { id: userId } });
      let persona = await this.personaRepo.findOne({ where: { user_id: userId } });

      if (user && !persona) {
        persona = this.personaRepo.create({
          user_id: user.id,
          monthly_income: 15_000_000,
          safe_spending_limit: 5_000_000,
          risk_appetite: 'MODERATE',
          emergency_fund_months: 3,
          spending_habits: ['Ăn uống', 'Mua sắm trực tuyến', 'Hóa đơn'],
        });
        persona = await this.personaRepo.save(persona);
      }

      if (user && persona) {
        const monthlyIncome = Number(persona.monthly_income || 15_000_000);
        const safeLimit = Number(persona.safe_spending_limit || 5_000_000);
        const risk = (persona.risk_appetite as 'LOW' | 'MODERATE' | 'HIGH') || 'MODERATE';
        const emergencyMonths = Number(persona.emergency_fund_months || 3);
        const habits = this.normalizeHabits(persona.spending_habits, monthlyIncome);

        return {
          user_id: user.id,
          email: user.email,
          full_name: user.full_name,
          masked_phone: user.phone_masked || '098****123',
          masked_account: '1029 **** **** 8842',
          monthly_income: monthlyIncome,
          safe_spending_limit: safeLimit,
          risk_appetite: risk,
          risk_label: RISK_LABELS[risk] || RISK_LABELS.MODERATE,
          emergency_fund_months: emergencyMonths,
          emergency_fund: Math.round(monthlyIncome * 0.5 * emergencyMonths),
          spending_habits: habits,
        };
      }
    }

    const p = this.memoryStore.getPersonaForUser(userId);
    return {
      user_id: p.user_id,
      full_name: p.full_name,
      masked_phone: p.masked_phone,
      masked_account: p.masked_account,
      monthly_income: p.monthly_income,
      safe_spending_limit: p.safe_spending_limit,
      risk_appetite: p.risk_appetite,
      risk_label: p.risk_label,
      emergency_fund_months: Math.max(1, Math.round(p.emergency_fund / Math.max(1, p.monthly_income * 0.5))),
      emergency_fund: p.emergency_fund,
      spending_habits: p.spending_habits,
    };
  }

  async updatePersona(userId: string, dto: UpdatePersonaDto) {
    if (this.userRepo && this.personaRepo) {
      const user = await this.userRepo.findOne({ where: { id: userId } });
      if (user && dto.full_name?.trim()) {
        user.full_name = dto.full_name.trim();
        await this.userRepo.save(user);
      }

      let persona = await this.personaRepo.findOne({ where: { user_id: userId } });
      if (!persona) {
        persona = this.personaRepo.create({ user_id: userId });
      }
      if (dto.monthly_income !== undefined) persona.monthly_income = dto.monthly_income;
      if (dto.safe_spending_limit !== undefined) persona.safe_spending_limit = dto.safe_spending_limit;
      if (dto.risk_appetite !== undefined) persona.risk_appetite = dto.risk_appetite;
      if (dto.emergency_fund_months !== undefined) {
        persona.emergency_fund_months = dto.emergency_fund_months;
      }
      if (dto.spending_habits !== undefined) {
        persona.spending_habits = dto.spending_habits as any;
      }
      await this.personaRepo.save(persona);
      return this.getPersona(userId);
    }

    const updated = this.memoryStore.updatePersonaForUser(userId, dto);
    return {
      user_id: updated.user_id,
      full_name: updated.full_name,
      masked_phone: updated.masked_phone,
      masked_account: updated.masked_account,
      monthly_income: updated.monthly_income,
      safe_spending_limit: updated.safe_spending_limit,
      risk_appetite: updated.risk_appetite,
      risk_label: updated.risk_label,
      emergency_fund: updated.emergency_fund,
      spending_habits: updated.spending_habits,
    };
  }

  private normalizeHabits(raw: any[], monthlyIncome: number) {
    if (!Array.isArray(raw) || raw.length === 0) {
      return [
        { category: 'Tiền nhà & Hóa đơn', amount: Math.round(monthlyIncome * 0.3), share: 30 },
        { category: 'Ăn uống & Sinh hoạt', amount: Math.round(monthlyIncome * 0.25), share: 25 },
        { category: 'Tiết kiệm & Dự phòng', amount: Math.round(monthlyIncome * 0.2), share: 20 },
      ];
    }
    if (typeof raw[0] === 'object' && raw[0] !== null && 'category' in raw[0]) {
      return raw;
    }
    const share = Math.round(100 / raw.length);
    return raw.map((label) => ({
      category: String(label),
      amount: Math.round((monthlyIncome * share) / 100),
      share,
    }));
  }
}
