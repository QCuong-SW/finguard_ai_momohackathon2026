import { Module, MiddlewareConsumer, NestModule, Controller, Get } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PiiMaskingMiddleware } from './common/middlewares/pii-masking.middleware';
import { StorageModule } from './common/storage/storage.module';
import { isPostgresEnabled } from './common/storage/storage.config';
import { AiBridgeModule } from './modules/ai-bridge/ai-bridge.module';
import { AuthModule } from './modules/auth/auth.module';
import { Public } from './modules/auth/decorators/public.decorator';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';
import { ScamModule } from './modules/scam/scam.module';
import { FinanceModule } from './modules/finance/finance.module';
import { RagModule } from './modules/rag/rag.module';
import { IncidentsModule } from './modules/incidents/incidents.module';
import { UsersModule } from './modules/users/users.module';
import { PrivacyModule } from './modules/privacy/privacy.module';

import { User } from './modules/users/entities/user.entity';
import { UserPersona } from './modules/users/entities/user-persona.entity';
import { Transaction } from './modules/finance/entities/transaction.entity';
import { ScamScan } from './modules/scam/entities/scam-scan.entity';
import { UserDocument } from './modules/rag/entities/user-document.entity';
import { IncidentReport } from './modules/incidents/entities/incident-report.entity';
import { AuditLog } from './modules/privacy/entities/audit-log.entity';

@Controller('health')
class HealthController {
  @Public()
  @Get()
  check() {
    return {
      status: 'ok',
      service: 'FinGuard Backend API',
      storage_mode: isPostgresEnabled() ? 'postgres' : 'memory-seeded',
      timestamp: new Date().toISOString(),
    };
  }
}

const typeOrmRoot = isPostgresEnabled()
  ? [
      TypeOrmModule.forRootAsync({
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (config: ConfigService) => ({
          type: 'postgres',
          host: config.get<string>('POSTGRES_HOST', 'localhost'),
          port: config.get<number>('POSTGRES_PORT', 5432),
          username: config.get<string>('POSTGRES_USER', 'finguard_admin'),
          password: config.get<string>('POSTGRES_PASSWORD', 'finguard_secret_pass_2026'),
          database: config.get<string>('POSTGRES_DB', 'finguard_db'),
          entities: [
            User,
            UserPersona,
            Transaction,
            ScamScan,
            UserDocument,
            IncidentReport,
            AuditLog,
          ],
          synchronize: true,
        }),
      }),
    ]
  : [];

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ...typeOrmRoot,
    StorageModule,
    AiBridgeModule,
    AuthModule,
    UsersModule,
    ScamModule,
    FinanceModule,
    RagModule,
    IncidentsModule,
    PrivacyModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Áp dụng PII Masking Middleware cho toàn bộ request để bảo vệ quyền riêng tư
    consumer.apply(PiiMaskingMiddleware).forRoutes('*');
  }
}
