import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { ScamService } from './scam.service';
import { ScanContentDto } from './dto/scan-content.dto';
import { maskIpAddress } from '../../common/utils/pii-sanitizer.util';
import { validateUploadedFileMagicBytes } from '../../common/utils/file-validator.util';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtPayload } from '../../common/auth/auth.types';

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15MB

@ApiTags('Scam Intelligence')
@ApiBearerAuth()
@Controller('scam')
export class ScamController {
  constructor(private readonly scamService: ScamService) {}

  @Post('scan')
  @ApiOperation({ summary: 'Quét nhận diện lừa đảo từ Tin nhắn hoặc URL' })
  @ApiResponse({ status: 200, description: 'Kết quả phân tích rủi ro và giải thích XAI' })
  async scanContent(
    @CurrentUser() user: JwtPayload,
    @Body() body: ScanContentDto,
    @Req() req: Request,
  ) {
    return this.scamService.scan(body, user.sub, {
      piiMaskedCount: (req as any).piiMaskedCount || 0,
      ipMasked: maskIpAddress(req.ip),
    });
  }

  @Post('scan-image')
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Quét lừa đảo trực tiếp từ ảnh chụp hoặc tệp đính kèm (Word, Excel, PDF, PPT, Markdown, Text, Ảnh)',
  })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES } }))
  async scanImage(
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file: { originalname: string; mimetype: string; buffer: Buffer } | undefined,
    @Req() req: Request,
  ) {
    if (!file || !file.buffer?.length) {
      throw new BadRequestException('Vui lòng chọn tệp ảnh hoặc tài liệu hợp lệ (tối đa 15MB).');
    }
    validateUploadedFileMagicBytes(file);
    return this.scamService.scanImage(
      file,
      user.sub,
      typeof req.body?.context === 'string' ? req.body.context : undefined,
      maskIpAddress(req.ip),
    );
  }

  @Post('scan-file')
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Quét lừa đảo từ mọi định dạng tệp tài liệu & ảnh (tối đa 15MB)' })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES } }))
  async scanFile(
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file: { originalname: string; mimetype: string; buffer: Buffer } | undefined,
    @Req() req: Request,
  ) {
    if (!file || !file.buffer?.length) {
      throw new BadRequestException('Vui lòng chọn tệp tài liệu hoặc ảnh hợp lệ (tối đa 15MB).');
    }
    validateUploadedFileMagicBytes(file);
    return this.scamService.scanImage(
      file,
      user.sub,
      typeof req.body?.context === 'string' ? req.body.context : undefined,
      maskIpAddress(req.ip),
    );
  }

  @Get('history')
  @ApiOperation({ summary: 'Lấy lịch sử quét rủi ro của tài khoản hiện tại (có phân trang)' })
  async getHistory(
    @CurrentUser() user: JwtPayload,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.scamService.findAll(
      user.sub,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
    );
  }
}
