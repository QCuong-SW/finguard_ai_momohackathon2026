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

@ApiTags('RAG Document & Knowledge')
@Controller('rag')
export class RagController {
  constructor(private readonly ragService: RagService) {}

  @Post('analyze-document')
  @ApiOperation({ summary: 'Phân tích nội dung hợp đồng / tài liệu và bóc tách Bẫy chữ nhỏ' })
  async analyzeDocument(@Body() body: AnalyzeDocumentDto) {
    return this.ragService.analyze(body);
  }

  @Post('upload-document')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Tải lên tệp hợp đồng thật (PDF, DOCX, TXT, Ảnh chụp) để AI đọc & rà soát bẫy chữ nhỏ' })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  async uploadDocument(
    @UploadedFile() file: { originalname: string; mimetype: string; buffer: Buffer } | undefined,
  ) {
    if (!file || !file.buffer?.length) {
      throw new BadRequestException('Vui lòng chọn tệp hợp đồng hợp lệ (PDF, DOCX, TXT hoặc Ảnh).');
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
