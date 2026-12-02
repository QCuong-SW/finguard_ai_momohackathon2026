import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsNumber, IsOptional, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'minhanh@finguard.vn' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'FinGuard@2026' })
  @IsString()
  @MinLength(6)
  password: string;

  @ApiPropertyOptional({ example: 'Nguyễn Minh Anh' })
  @IsOptional()
  @IsString()
  full_name?: string;

  @ApiPropertyOptional({ example: '0987654123' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: 15000000 })
  @IsOptional()
  @IsNumber()
  monthly_income?: number;

  @ApiPropertyOptional({ example: 5000000 })
  @IsOptional()
  @IsNumber()
  safe_spending_limit?: number;
}

export class LoginDto {
  @ApiProperty({ example: 'minhanh@finguard.vn' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'FinGuard@2026' })
  @IsString()
  @IsNotEmpty()
  password: string;
}
