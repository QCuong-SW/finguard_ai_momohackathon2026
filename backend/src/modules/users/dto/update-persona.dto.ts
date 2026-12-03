import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class UpdatePersonaDto {
  @ApiPropertyOptional({ example: 'Nguyễn Minh Tuấn' })
  @IsOptional()
  @IsString()
  full_name?: string;

  @ApiPropertyOptional({ example: 22000000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  monthly_income?: number;

  @ApiPropertyOptional({ example: 6000000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  safe_spending_limit?: number;

  @ApiPropertyOptional({ enum: ['LOW', 'MODERATE', 'HIGH'] })
  @IsOptional()
  @IsIn(['LOW', 'MODERATE', 'HIGH'])
  risk_appetite?: 'LOW' | 'MODERATE' | 'HIGH';

  @ApiPropertyOptional({ example: 6 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(60)
  emergency_fund_months?: number;

  @ApiPropertyOptional({ example: ['Ăn uống', 'Thuê nhà', 'Mua sắm trực tuyến'] })
  @IsOptional()
  @IsArray()
  spending_habits?: any[];
}
