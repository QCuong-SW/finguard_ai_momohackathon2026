import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsEnum, IsNumber, IsOptional, Min } from 'class-validator';

export enum RiskAppetite {
  LOW = 'LOW',
  MODERATE = 'MODERATE',
  HIGH = 'HIGH',
}

export class UpdateUserPersonaDto {
  @ApiPropertyOptional({ example: 18000000, description: 'Thu nhập hàng tháng (VNĐ)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  monthly_income?: number;

  @ApiPropertyOptional({ example: 6000000, description: 'Hạn mức chi tiêu an toàn (VNĐ)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  safe_spending_limit?: number;

  @ApiPropertyOptional({ example: 6, description: 'Số tháng quỹ dự phòng khẩn cấp' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  emergency_fund_months?: number;

  @ApiPropertyOptional({
    example: 'MODERATE',
    enum: RiskAppetite,
    description: 'Khẩu vị rủi ro tài chính (LOW, MODERATE, HIGH)',
  })
  @IsOptional()
  @IsEnum(RiskAppetite)
  risk_appetite?: 'LOW' | 'MODERATE' | 'HIGH';

  @ApiPropertyOptional({
    type: [Object],
    example: [
      { category: 'Thuê nhà & Hóa đơn', amount: 5300000, share: 42 },
      { category: 'Ăn uống & Sinh hoạt', amount: 2850000, share: 23 },
    ],
    description: 'Danh sách thói quen / phân bổ chi tiêu',
  })
  @IsOptional()
  @IsArray()
  spending_habits?: any[];
}

