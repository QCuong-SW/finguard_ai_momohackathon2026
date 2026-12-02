import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class ScanContentDto {
  @ApiProperty({ example: 'TEXT', enum: ['TEXT', 'IMAGE', 'IMAGE_OCR', 'URL'] })
  @IsString()
  @IsIn(['TEXT', 'IMAGE', 'IMAGE_OCR', 'URL'])
  type: string;

  @ApiProperty({ example: 'Em là cán bộ phòng CSGT, thông báo phạt nguội 5.000.000đ...' })
  @IsString()
  @IsNotEmpty()
  content: string;

  @ApiPropertyOptional({ example: 'Tin nhắn từ số điện thoại lạ qua Zalo' })
  @IsOptional()
  @IsString()
  context?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  user_id?: string;
}
