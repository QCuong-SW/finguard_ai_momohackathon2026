import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { User } from '../users/entities/user.entity';
import { UserPersona } from '../users/entities/user-persona.entity';
import { isPostgresEnabled } from '../../common/storage/storage.config';
import { JwtStrategy } from '../../common/auth/jwt.strategy';
import { resolveJwtSecret } from '../../common/auth/auth.types';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    ...(isPostgresEnabled() ? [TypeOrmModule.forFeature([User, UserPersona])] : []),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: resolveJwtSecret(config),
        signOptions: { expiresIn: config.get<string>('JWT_EXPIRES_IN', '7d') },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [AuthService, JwtModule, PassportModule],
})
export class AuthModule {}
