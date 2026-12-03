import { Body, Controller, Get, Optional, Patch } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MemoryStoreService } from '../../common/storage/memory-store.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserPersona } from './entities/user-persona.entity';
import { UpdateUserPersonaDto } from './dto/update-persona.dto';

const RISK_LABEL_MAP: Record<'LOW' | 'MODERATE' | 'HIGH', string> = {
  LOW: 'Thận trọng cao',
  MODERATE: 'Thận trọng vừa phải',
  HIGH: 'Chấp nhận rủi ro cao',
};

@ApiTags('Users & Persona')
@Controller('users')
export class UsersController {
  constructor(
    private readonly memoryStore: MemoryStoreService,
    @Optional()
    @InjectRepository(UserPersona)
    private readonly userPersonaRepo: Repository<UserPersona> | null,
  ) {}

  private toPersonaResponse() {
    const p = this.memoryStore.persona;
    return {
      id: p.id,
      user_id: p.user_id,
      full_name: p.full_name,
      masked_phone: p.masked_phone,
      masked_account: p.masked_account,
      monthly_income: p.monthly_income,
      safe_spending_limit: p.safe_spending_limit,
      risk_appetite: p.risk_appetite,
      risk_label: p.risk_label,
      emergency_fund: p.emergency_fund,
      emergency_fund_months: p.emergency_fund_months ?? 3,
      spending_habits: p.spending_habits,
      updated_at: p.updated_at,
    };
  }

  @Get('persona')
  @ApiOperation({ summary: 'Lấy hồ sơ đặc trưng tài chính User Persona' })
  async getPersona(@CurrentUser('sub') userId?: string) {
    if (this.userPersonaRepo && userId) {
      const dbPersona = await this.userPersonaRepo.findOne({ where: { user_id: userId } });
      if (dbPersona) {
        return {
          ...this.toPersonaResponse(),
          id: dbPersona.id,
          user_id: dbPersona.user_id,
          monthly_income: Number(dbPersona.monthly_income),
          safe_spending_limit: Number(dbPersona.safe_spending_limit),
          risk_appetite: dbPersona.risk_appetite,
          risk_label:
            RISK_LABEL_MAP[dbPersona.risk_appetite as 'LOW' | 'MODERATE' | 'HIGH'] ||
            this.memoryStore.persona.risk_label,
          emergency_fund_months: dbPersona.emergency_fund_months,
          spending_habits: dbPersona.spending_habits,
          updated_at: dbPersona.updated_at,
        };
      }
    }
    return this.toPersonaResponse();
  }

  @Patch('persona')
  @ApiOperation({ summary: 'Cập nhật hồ sơ đặc trưng tài chính User Persona' })
  async updatePersona(
    @Body() dto: UpdateUserPersonaDto,
    @CurrentUser('sub') userId?: string,
  ) {
    const p = this.memoryStore.persona;
    const targetUserId = userId || p.user_id;
    const now = new Date();

    if (dto.monthly_income !== undefined) {
      p.monthly_income = dto.monthly_income;
    }
    if (dto.safe_spending_limit !== undefined) {
      p.safe_spending_limit = dto.safe_spending_limit;
    }
    if (dto.emergency_fund_months !== undefined) {
      p.emergency_fund_months = dto.emergency_fund_months;
    }
    if (dto.risk_appetite !== undefined) {
      p.risk_appetite = dto.risk_appetite;
      p.risk_label = RISK_LABEL_MAP[dto.risk_appetite];
    }
    if (dto.spending_habits !== undefined) {
      p.spending_habits = dto.spending_habits;
    }
    p.updated_at = now;

    if (this.userPersonaRepo) {
      const dbPersona =
        (await this.userPersonaRepo.findOne({ where: { user_id: targetUserId } })) ||
        (await this.userPersonaRepo.findOne({ where: {} }));

      if (dbPersona) {
        if (dto.monthly_income !== undefined) dbPersona.monthly_income = dto.monthly_income;
        if (dto.safe_spending_limit !== undefined) {
          dbPersona.safe_spending_limit = dto.safe_spending_limit;
        }
        if (dto.emergency_fund_months !== undefined) {
          dbPersona.emergency_fund_months = dto.emergency_fund_months;
        }
        if (dto.risk_appetite !== undefined) dbPersona.risk_appetite = dto.risk_appetite;
        if (dto.spending_habits !== undefined) {
          dbPersona.spending_habits = dto.spending_habits as any;
        }
        dbPersona.updated_at = now;
        await this.userPersonaRepo.save(dbPersona);
      }
    }

    return this.toPersonaResponse();
  }
}
