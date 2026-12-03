import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FinanceService } from './finance.service';
import {
  AdvisorDecisionDto,
  CreateTransactionDto,
  UpdateTransactionStatusDto,
} from './dto/finance.dto';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtPayload } from '../../common/auth/auth.types';

const MAX_STATEMENT_BYTES = 5 * 1024 * 1024; // 5MB

@ApiTags('Financial Risk & Persona')
@ApiBearerAuth()
@Controller('finance')
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Get('transactions')
  @ApiOperation({ summary: 'Lấy danh sách lịch sử giao dịch của tài khoản hiện tại (có phân trang)' })
  async getTransactions(
    @CurrentUser() user: JwtPayload,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.financeService.getTransactions(
      user.sub,
      page ? Number(page) : 1,
      limit ? Number(limit) : 50,
    );
  }

  @Post('transactions')
  @ApiOperation({ summary: 'Thêm mới giao dịch và tự động phát hiện bất thường' })
  async addTransaction(@CurrentUser() user: JwtPayload, @Body() body: CreateTransactionDto) {
    return this.financeService.addTransaction(body, user.sub);
  }

  @Post('import-statement')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Nhập tệp sao kê giao dịch (.csv / .tsv) để tự động phân tích dòng tiền & bất thường' })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_STATEMENT_BYTES } }))
  async importStatement(
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file: { originalname: string; mimetype: string; buffer: Buffer } | undefined,
  ) {
    if (!file || !file.buffer?.length) {
      throw new BadRequestException('Vui lòng tải lên tệp sao kê .csv hoặc .tsv hợp lệ (tối đa 5MB).');
    }
    return this.financeService.importStatement(file, user.sub);
  }

  @Patch('transactions/:id/status')
  @ApiOperation({ summary: 'Cập nhật trạng thái xác minh giao dịch (VERIFIED / REPORTED)' })
  async updateTransactionStatus(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: UpdateTransactionStatusDto,
  ) {
    return this.financeService.updateTransactionStatus(id, body, user.sub);
  }

  @Get('anomalies')
  @ApiOperation({ summary: 'Phát hiện biến động tài chính bất thường & Tốc độ tiêu ngân sách' })
  async getAnomalies(@CurrentUser() user: JwtPayload) {
    return this.financeService.getAnomalies(user.sub);
  }

  @Post('advisor/decision')
  @ApiOperation({ summary: 'Trợ lý gợi ý quyết định & chi tiêu dựa trên Persona' })
  async getAdvisorDecision(@CurrentUser() user: JwtPayload, @Body() body: AdvisorDecisionDto) {
    return this.financeService.getAdvisorDecision(body, user.sub);
  }
}
