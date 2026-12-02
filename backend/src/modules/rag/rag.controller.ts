import { Controller, Post, Body, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { RagService } from './rag.service';
import { AnalyzeDocumentDto, RagChatDto } from './dto/rag.dto';

@ApiTags('RAG Document & Knowledge')
@Controller('rag')
export class RagController {
  constructor(private readonly ragService: RagService) {}

  @Post('analyze-document')
  @ApiOperation({ summary: 'Phân tích tài liệu PDF/Hợp đồng vay và bóc tách Bẫy chữ nhỏ' })
  async analyzeDocument(@Body() body: AnalyzeDocumentDto) {
    return this.ragService.analyze(body);
  }

  @Post('chat')
  @ApiOperation({ summary: 'Hỏi đáp trực tiếp Q&A với hợp đồng đối chiếu kho tri thức RAG cố định' })
  async chatDocument(@Body() body: RagChatDto) {
    return this.ragService.chat(body);
  }

  @Get('documents')
  @ApiOperation({ summary: 'Lấy danh sách tài liệu đã phân tích' })
  async getDocuments() {
    return this.ragService.findAll();
  }
}
