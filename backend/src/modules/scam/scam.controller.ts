import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { ScamService } from './scam.service';
import { ScanContentDto } from './dto/scan-content.dto';
import { maskIpAddress } from '../../common/utils/pii-sanitizer.util';

@ApiTags('Scam Intelligence')
@Controller('scam')
export class ScamController {
  constructor(private readonly scamService: ScamService) {}

  @Post('scan')
  @ApiOperation({ summary: 'Quét nhận diện lừa đảo từ Tin nhắn hoặc URL' })
  @ApiResponse({ status: 200, description: 'Kết quả phân tích rủi ro và giải thích XAI' })
  async scanContent(@Body() body: ScanContentDto, @Req() req: Request) {
    return this.scamService.scan(body, {
      piiMaskedCount: (req as any).piiMaskedCount || 0,
      ipMasked: maskIpAddress(req.ip),
    });
  }

  @Post('scan-image')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Quét nhận diện lừa đảo trực tiếp từ ảnh chụp màn hình (Gemini Vision)' })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  async scanImage(
    @UploadedFile() file: { originalname: string; mimetype: string; buffer: Buffer } | undefined,
    @Req() req: Request,
  ) {
    if (!file || !file.buffer?.length) {
      throw new BadRequestException('Vui lòng chọn tệp ảnh hợp lệ (PNG, JPG, WebP).');
    }
    if (!file.mimetype.startsWith('image/')) {
      throw new BadRequestException('Chỉ hỗ trợ định dạng tệp ảnh chụp màn hình.');
    }
    return this.scamService.scanImage(
      file,
      typeof req.body?.context === 'string' ? req.body.context : undefined,
      maskIpAddress(req.ip),
    );
  }

  @Get('history')
  @ApiOperation({ summary: 'Lấy lịch sử quét rủi ro gần nhất' })
  async getHistory() {
    return this.scamService.findAll();
  }
}
