import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface AuthUser {
  sub: string;
  email: string;
  full_name?: string;
}

export const CurrentUser = createParamDecorator(
  (data: keyof AuthUser | 'id' | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user as (AuthUser & { id?: string }) | undefined;
    if (!user) return undefined;
    if (data === 'id') return user.id ?? user.sub;
    return data ? user[data] : user;
  },
);

