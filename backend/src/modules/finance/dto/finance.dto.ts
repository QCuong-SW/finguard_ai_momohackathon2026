import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateTransactionDto {
  @ApiProperty({ example: 2500000 })
  @IsNumber()
  @Min(1)
  amount: number;

  @ApiProperty({ example: 'Mua sắm' })
  @IsString()
  @IsNotEmpty()
  category: string;

  @ApiProperty({ example: 'NGUYEN VAN X - MB BANK' })
  @IsString()
  @IsNotEmpty()
  recipient: string;

  @ApiPropertyOptional({ example: 'Thanh toán đơn hàng' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  user_id?: string;
}

export class UpdateTransactionStatusDto {
  @ApiProperty({ example: 'VERIFIED', enum: ['PENDING_REVIEW', 'VERIFIED', 'REPORTED'] })
  @IsString()
  @IsIn(['PENDING_REVIEW', 'VERIFIED', 'REPORTED'])
  status: 'PENDING_REVIEW' | 'VERIFIED' | 'REPORTED';
}

export class AdvisorDecisionDto {
  @ApiProperty({ example: 'SPENDING', enum: ['SPENDING', 'INVESTMENT', 'BORROWING'] })
  @IsString()
  @IsIn(['SPENDING', 'INVESTMENT', 'BORROWING'])
  proposed_action: 'SPENDING' | 'INVESTMENT' | 'BORROWING';

  @ApiProperty({ example: 4200000 })
  @IsNumber()
  @Min(1)
  amount: number;

  @ApiProperty({ example: 'Mua sắm / Điện tử' })
  @IsString()
  @IsNotEmpty()
  category: string;

  @ApiPropertyOptional({ example: 'Mua tai nghe Bluetooth trả góp 3 tháng' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  linked_document_id?: string | null;
}
