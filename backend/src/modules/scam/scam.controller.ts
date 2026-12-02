import { Controller, Post, Body, Get, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Request } from 'express';
import { ScamService } from './scam.service';
import { ScanContentDto } from './dto/scan-content.dto';
import { maskIpAddress } from '../../common/utils/pii-sanitizer.util';

@ApiTags('Scam Intelligence')
@Controller('scam')
export class ScamController {
  constructor(private readonly scamService: ScamService) {}

  @Post('scan')
  @ApiOperation({ summary: 'Quét nhận diện lừa đảo từ Tin nhắn, Ảnh OCR hoặc URL' })
  @ApiResponse({ status: 200, description: 'Kết quả phân tích rủi ro và giải thích XAI' })
  async scanContent(@Body() body: ScanContentDto, @Req() req: Request) {
    return this.scamService.scan(body, {
      piiMaskedCount: (req as any).piiMaskedCount || 0,
      ipMasked: maskIpAddress(req.ip),
    });
  }

  @Get('history')
  @ApiOperation({ summary: 'Lấy lịch sử quét rủi ro gần nhất' })
  async getHistory() {
    return this.scamService.findAll();
  }
}
