import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class TestPiiDto {
  @ApiProperty({
    example: 'Tôi tên Minh Anh, SĐT 0987654123, CCCD 079201008451, đã chuyển tiền tới STK 10293847561234.',
  })
  @IsString()
  @IsNotEmpty()
  text: string;
}
