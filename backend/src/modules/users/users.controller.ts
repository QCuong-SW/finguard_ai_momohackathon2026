import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { MemoryStoreService } from '../../common/storage/memory-store.service';

@ApiTags('Users & Persona')
@Controller('users')
export class UsersController {
  constructor(private readonly memoryStore: MemoryStoreService) {}

  @Get('persona')
  @ApiOperation({ summary: 'Lấy hồ sơ đặc trưng tài chính User Persona' })
  getPersona() {
    const p = this.memoryStore.persona;
    return {
      full_name: p.full_name,
      masked_phone: p.masked_phone,
      masked_account: p.masked_account,
      monthly_income: p.monthly_income,
      safe_spending_limit: p.safe_spending_limit,
      risk_appetite: p.risk_appetite,
      risk_label: p.risk_label,
      emergency_fund: p.emergency_fund,
      spending_habits: p.spending_habits,
    };
  }
}
