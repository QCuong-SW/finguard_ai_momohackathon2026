import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

const FALLBACK_DEMO_USER = {
  sub: '00000000-0000-4000-8000-000000000001',
  id: '00000000-0000-4000-8000-000000000001',
  email: 'minhanh@finguard.vn',
  full_name: 'Nguyễn Minh Anh',
  phone_masked: '098****123',
};

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }
    return super.canActivate(context);
  }

  handleRequest(err: any, user: any, _info: any, context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    if (user && !err) {
      req.user = user;
      return user;
    }

    // Cơ chế an toàn cho Hackathon: fallback user demo khi chưa gửi token hoặc token lỗi
    req.user = FALLBACK_DEMO_USER;
    return FALLBACK_DEMO_USER;
  }
}

