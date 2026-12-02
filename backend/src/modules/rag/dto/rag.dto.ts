import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class AnalyzeDocumentDto {
  @ApiProperty({ example: 'Hop_Dong_Vay_Tieu_Dung_Nhanh.pdf' })
  @IsString()
  @IsNotEmpty()
  doc_name: string;

  @ApiPropertyOptional({ example: 'Lãi suất ưu đãi 0.99%/tháng cho 3 tháng đầu...' })
  @IsOptional()
  @IsString()
  text?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  user_id?: string;
}

export class RagChatDto {
  @ApiProperty({ example: 'Hop_Dong_Vay_Tieu_Dung_Nhanh.pdf' })
  @IsString()
  @IsNotEmpty()
  doc_name: string;

  @ApiPropertyOptional({ example: 'doc_loan_4412' })
  @IsOptional()
  @IsString()
  document_id?: string;

  @ApiPropertyOptional({ example: 'Nội dung hợp đồng hoặc trích đoạn điều khoản' })
  @IsOptional()
  @IsString()
  document_text?: string;

  @ApiProperty({ example: 'Nếu tôi chậm trả 3 ngày thì bị tính phí phạt thế nào?' })
  @IsString()
  @IsNotEmpty()
  question: string;
}
