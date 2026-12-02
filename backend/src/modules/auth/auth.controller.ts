import { Controller, Post, Body, Req } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';
import { maskIpAddress } from '../../common/utils/pii-sanitizer.util';

@ApiTags('Authentication & Privacy')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Đăng ký tài khoản người dùng mới' })
  async register(@Body() body: RegisterDto, @Req() req: Request) {
    return this.authService.register(body, maskIpAddress(req.ip));
  }

  @Post('login')
  @ApiOperation({ summary: 'Đăng nhập và nhận JWT Token' })
  async login(@Body() body: LoginDto, @Req() req: Request) {
    return this.authService.login(body, maskIpAddress(req.ip));
  }
}
