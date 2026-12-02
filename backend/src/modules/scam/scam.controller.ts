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

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15MB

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
  @ApiOperation({
    summary: 'Quét lừa đảo trực tiếp từ ảnh chụp hoặc tệp đính kèm (Word, Excel, PDF, PPT, Markdown, Text, Ảnh)',
  })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES } }))
  async scanImage(
    @UploadedFile() file: { originalname: string; mimetype: string; buffer: Buffer } | undefined,
    @Req() req: Request,
  ) {
    if (!file || !file.buffer?.length) {
      throw new BadRequestException('Vui lòng chọn tệp ảnh hoặc tài liệu hợp lệ (tối đa 15MB).');
    }
    return this.scamService.scanImage(
      file,
      typeof req.body?.context === 'string' ? req.body.context : undefined,
      maskIpAddress(req.ip),
    );
  }

  @Post('scan-file')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Quét lừa đảo từ mọi định dạng tệp tài liệu & ảnh (tối đa 15MB)' })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES } }))
  async scanFile(
    @UploadedFile() file: { originalname: string; mimetype: string; buffer: Buffer } | undefined,
    @Req() req: Request,
  ) {
    if (!file || !file.buffer?.length) {
      throw new BadRequestException('Vui lòng chọn tệp tài liệu hoặc ảnh hợp lệ (tối đa 15MB).');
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
