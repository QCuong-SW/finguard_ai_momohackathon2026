import { Controller, Post, Get, Body, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';
import { maskIpAddress } from '../../common/utils/pii-sanitizer.util';
import { Public } from '../../common/auth/public.decorator';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtPayload } from '../../common/auth/auth.types';

@ApiTags('Authentication & Privacy')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Đăng ký tài khoản người dùng mới' })
  async register(@Body() body: RegisterDto, @Req() req: Request) {
    return this.authService.register(body, maskIpAddress(req.ip));
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  @ApiOperation({ summary: 'Đăng nhập và nhận JWT Token' })
  async login(@Body() body: LoginDto, @Req() req: Request) {
    return this.authService.login(body, maskIpAddress(req.ip));
  }

  @Public()
  @Post('demo')
  @ApiOperation({ summary: 'Đăng nhập nhanh bằng tài khoản trải nghiệm để nhận JWT thật' })
  async demoLogin(@Req() req: Request) {
    return this.authService.demoLogin(maskIpAddress(req.ip));
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Lấy thông tin tài khoản hiện tại từ JWT Token' })
  async getMe(@CurrentUser() user: JwtPayload) {
    return this.authService.getMe(user.sub);
  }
}
