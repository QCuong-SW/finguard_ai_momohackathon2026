import { ConfigService } from '@nestjs/config';

export interface JwtPayload {
  sub: string;
  email: string;
}

const DEV_FALLBACK_JWT_SECRET = 'finguard_dev_only_jwt_secret_change_in_prod';

export function resolveJwtSecret(config: ConfigService): string {
  const secret = (config.get<string>('JWT_SECRET') || '').trim();
  const isProd = config.get<string>('NODE_ENV') === 'production';

  if (isProd) {
    if (!secret || secret.length < 32 || secret.includes('hackathon') || secret.includes('change_in_prod')) {
      throw new Error(
        'FATAL: JWT_SECRET must be set to a strong secret (>= 32 chars) when NODE_ENV=production.',
      );
    }
    return secret;
  }

  return secret || DEV_FALLBACK_JWT_SECRET;
}
