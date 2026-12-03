import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { RagService } from './rag.service';
import { AnalyzeDocumentDto, RagChatDto } from './dto/rag.dto';
import { validateUploadedFileMagicBytes } from '../../common/utils/file-validator.util';
import { Public } from '../../common/auth/public.decorator';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtPayload } from '../../common/auth/auth.types';

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15MB

@ApiTags('RAG Document & Knowledge')
@ApiBearerAuth()
@Controller('rag')
export class RagController {
  constructor(private readonly ragService: RagService) {}

  @Public()
  @Get('supported-formats')
  @ApiOperation({ summary: 'Danh sách định dạng tài liệu & ảnh được hỗ trợ phân tích' })
  getSupportedFormats() {
    return {
      max_size_mb: 15,
      categories: {
        word: ['.docx', '.doc'],
        excel: ['.xlsx', '.xls', '.csv', '.tsv'],
        powerpoint: ['.pptx', '.ppt'],
        pdf: ['.pdf'],
        markdown: ['.md', '.markdown'],
        text: ['.txt', '.rtf', '.json'],
        image: ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.tiff', '.heic'],
      },
    };
  }

  @Post('analyze-document')
  @ApiOperation({ summary: 'Phân tích nội dung hợp đồng / tài liệu và bóc tách Bẫy chữ nhỏ' })
  async analyzeDocument(@CurrentUser() user: JwtPayload, @Body() body: AnalyzeDocumentDto) {
    return this.ragService.analyze(body, user.sub);
  }

  @Post('upload-document')
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Tải lên tệp thật (Word, Excel, PDF, PowerPoint, Markdown, Văn bản, Ảnh) để AI đọc & phát hiện bẫy chữ nhỏ',
  })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES } }))
  async uploadDocument(
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file: { originalname: string; mimetype: string; buffer: Buffer } | undefined,
  ) {
    if (!file || !file.buffer?.length) {
      throw new BadRequestException(
        'Vui lòng chọn tệp hợp lệ (Word, Excel, PDF, PowerPoint, Markdown, Text hoặc Ảnh, tối đa 15MB).',
      );
    }
    validateUploadedFileMagicBytes(file);
    return this.ragService.analyzeUploadedFile(file, user.sub);
  }

  @Post('chat')
  @ApiOperation({ summary: 'Hỏi đáp trực tiếp Q&A với hợp đồng đối chiếu kho tri thức cố định' })
  async chatDocument(@CurrentUser() user: JwtPayload, @Body() body: RagChatDto) {
    return this.ragService.chat(body, user.sub);
  }

  @Get('documents')
  @ApiOperation({ summary: 'Lấy danh sách tài liệu đã phân tích của tài khoản hiện tại (có phân trang)' })
  async getDocuments(
    @CurrentUser() user: JwtPayload,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.ragService.findAll(
      user.sub,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
    );
  }
}
