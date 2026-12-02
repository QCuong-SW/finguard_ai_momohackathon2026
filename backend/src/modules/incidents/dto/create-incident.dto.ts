import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateIncidentReportDto {
  @ApiPropertyOptional({ example: 'Bị lừa mạo danh ngân hàng nâng hạn mức thẻ tín dụng' })
  @IsOptional()
  @IsString()
  summary?: string;

  @ApiPropertyOptional({ example: 8500000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  total_loss?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  attached_scam_id?: string | null;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  attached_tx_ids?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  scam_ids?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  transaction_ids?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  timeline?: { time: string; event: string }[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  user_id?: string;
}
