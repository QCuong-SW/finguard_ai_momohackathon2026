import { Controller, Delete, Get, Post, Body, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { Request } from 'express';
import { PrivacyService } from './privacy.service';
import { maskIpAddress } from '../../common/utils/pii-sanitizer.util';
import { TestPiiDto } from './dto/privacy.dto';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtPayload } from '../../common/auth/auth.types';

@ApiTags('Privacy & Security')
@ApiBearerAuth()
@Controller('privacy')
export class PrivacyController {
  constructor(private readonly privacyService: PrivacyService) {}

  @Get('audit-logs')
  @ApiOperation({ summary: 'Lấy nhật ký kiểm toán bảo mật & PII Masking của tài khoản hiện tại' })
  getAuditLogs(
    @CurrentUser() user: JwtPayload,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.privacyService.getAuditLogs(
      user.sub,
      page ? Number(page) : 1,
      limit ? Number(limit) : 25,
    );
  }

  @Post('test-pii')
  @ApiOperation({ summary: 'Kiểm thử trực tiếp bộ lọc che thông tin nhạy cảm (PII Sanitizer)' })
  testPii(@CurrentUser() user: JwtPayload, @Body() body: TestPiiDto, @Req() req: Request) {
    return this.privacyService.testPii(user.sub, body.text, maskIpAddress(req.ip));
  }

  @Delete('my-data')
  @ApiOperation({
    summary: 'Xóa toàn bộ dữ liệu cá nhân của tài khoản đang đăng nhập (Luật BVDLCN 91/2025/QH15)',
  })
  deleteMyData(@CurrentUser() user: JwtPayload, @Req() req: Request) {
    return this.privacyService.deleteMyData(user.sub, maskIpAddress(req.ip));
  }
}
