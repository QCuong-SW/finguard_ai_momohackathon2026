import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RagService } from './rag.service';
import { AnalyzeDocumentDto, RagChatDto } from './dto/rag.dto';

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15MB

@ApiTags('RAG Document & Knowledge')
@Controller('rag')
export class RagController {
  constructor(private readonly ragService: RagService) {}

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
  async analyzeDocument(@Body() body: AnalyzeDocumentDto) {
    return this.ragService.analyze(body);
  }

  @Post('upload-document')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Tải lên tệp thật (Word, Excel, PDF, PowerPoint, Markdown, Văn bản, Ảnh) để AI đọc & phát hiện bẫy chữ nhỏ',
  })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES } }))
  async uploadDocument(
    @UploadedFile() file: { originalname: string; mimetype: string; buffer: Buffer } | undefined,
  ) {
    if (!file || !file.buffer?.length) {
      throw new BadRequestException(
        'Vui lòng chọn tệp hợp lệ (Word, Excel, PDF, PowerPoint, Markdown, Text hoặc Ảnh, tối đa 15MB).',
      );
    }
    return this.ragService.analyzeUploadedFile(file);
  }

  @Post('chat')
  @ApiOperation({ summary: 'Hỏi đáp trực tiếp Q&A với hợp đồng đối chiếu kho tri thức cố định' })
  async chatDocument(@Body() body: RagChatDto) {
    return this.ragService.chat(body);
  }

  @Get('documents')
  @ApiOperation({ summary: 'Lấy danh sách tài liệu đã phân tích' })
  async getDocuments() {
    return this.ragService.findAll();
  }
}
