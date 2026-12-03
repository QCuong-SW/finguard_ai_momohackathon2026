import { Controller, Delete, Get, Post, Body, Req } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Request } from 'express';
import { MemoryStoreService } from '../../common/storage/memory-store.service';
import { maskIpAddress, maskPiiText } from '../../common/utils/pii-sanitizer.util';
import { Public } from '../auth/decorators/public.decorator';
import { TestPiiDto } from './dto/privacy.dto';

@ApiTags('Privacy & Security')
@Controller('privacy')
export class PrivacyController {
  constructor(private readonly memoryStore: MemoryStoreService) {}

  @Get('audit-logs')
  @ApiOperation({ summary: 'Lấy nhật ký kiểm toán bảo mật & PII Masking (Audit Logs)' })
  getAuditLogs() {
    return this.memoryStore.auditLogs;
  }

  @Public()
  @Post('test-pii')
  @ApiOperation({ summary: 'Kiểm thử trực tiếp bộ lọc che thông tin nhạy cảm (PII Sanitizer)' })
  testPii(@Body() body: TestPiiDto, @Req() req: Request) {
    const result = maskPiiText(body.text);
    if (result.maskedCount > 0) {
      this.memoryStore.addAuditLog(
        'PII_MASK',
        `Kiểm thử PII Sanitizer: đã che ${result.maskedCount} trường (${result.maskedTypes.join(', ')})`,
        maskIpAddress(req.ip),
      );
    }
    return {
      masked_text: result.maskedText,
      masked_count: result.maskedCount,
      masked_types: result.maskedTypes,
    };
  }

  @Delete('my-data')
  @ApiOperation({ summary: 'Xóa toàn bộ dữ liệu cá nhân theo quyền riêng tư (Nghị định 13/2023/NĐ-CP)' })
  deleteMyData() {
    const summary = this.memoryStore.clearUserData();
    return {
      status: 'DELETED',
      message: 'Đã xóa toàn bộ lịch sử quét, tài liệu phân tích và hồ sơ sự cố khỏi hệ thống.',
      ...summary,
    };
  }
}
