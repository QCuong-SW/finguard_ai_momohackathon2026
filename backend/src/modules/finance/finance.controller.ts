import { Controller, Get, Post, Patch, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { FinanceService } from './finance.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  AdvisorDecisionDto,
  CreateTransactionDto,
  UpdateTransactionStatusDto,
} from './dto/finance.dto';

@ApiTags('Financial Risk & Persona')
@Controller('finance')
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Get('transactions')
  @ApiOperation({ summary: 'Lấy danh sách lịch sử giao dịch' })
  async getTransactions(@Query('user_id') userId?: string) {
    return this.financeService.getTransactions(userId);
  }

  @Post('transactions')
  @ApiOperation({ summary: 'Thêm mới giao dịch và tự động phát hiện bất thường' })
  async addTransaction(
    @Body() body: CreateTransactionDto,
    @CurrentUser('sub') userId?: string,
  ) {
    return this.financeService.addTransaction({
      ...body,
      user_id: body.user_id || userId,
    });
  }

  @Patch('transactions/:id/status')
  @ApiOperation({ summary: 'Cập nhật trạng thái xác minh giao dịch (VERIFIED / REPORTED)' })
  async updateTransactionStatus(
    @Param('id') id: string,
    @Body() body: UpdateTransactionStatusDto,
  ) {
    return this.financeService.updateTransactionStatus(id, body);
  }

  @Get('anomalies')
  @ApiOperation({ summary: 'Phát hiện biến động tài chính bất thường & Tốc độ tiêu ngân sách' })
  async getAnomalies(@Query('user_id') userId?: string) {
    return this.financeService.getAnomalies(userId);
  }

  @Post('advisor/decision')
  @ApiOperation({ summary: 'Trợ lý gợi ý quyết định & chi tiêu dựa trên Persona' })
  async getAdvisorDecision(@Body() body: AdvisorDecisionDto) {
    return this.financeService.getAdvisorDecision(body);
  }
}
