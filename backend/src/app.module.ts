import {
  Controller,
  Get,
  MiddlewareConsumer,
  Module,
  NestModule,
  Optional,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { DataSource } from 'typeorm';
import axios from 'axios';
import { PiiMaskingMiddleware } from './common/middlewares/pii-masking.middleware';
import { StorageModule } from './common/storage/storage.module';
import { isPostgresEnabled } from './common/storage/storage.config';
import { JwtAuthGuard } from './common/auth/jwt-auth.guard';
import { Public } from './common/auth/public.decorator';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { AiBridgeModule } from './modules/ai-bridge/ai-bridge.module';
import { AuthModule } from './modules/auth/auth.module';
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
  constructor(
    private readonly config: ConfigService,
    @Optional()
    private readonly dataSource: DataSource | null,
  ) {}

  @Public()
  @Get()
  async check() {
    let dbStatus: 'up' | 'down' | 'memory-mode' = 'memory-mode';
    if (isPostgresEnabled()) {
      try {
        if (this.dataSource?.isInitialized) {
          await this.dataSource.query('SELECT 1');
          dbStatus = 'up';
        } else {
          dbStatus = 'down';
        }
      } catch {
        dbStatus = 'down';
      }
    }

    let aiEngineStatus: 'up' | 'down' = 'down';
    const aiUrl = this.config.get<string>('AI_ENGINE_URL', 'http://localhost:8000');
    try {
      const res = await axios.get(`${aiUrl}/`, { timeout: 2500 });
      aiEngineStatus = res.status === 200 ? 'up' : 'down';
    } catch {
      aiEngineStatus = 'down';
    }

    const healthy = dbStatus !== 'down';
    return {
      status: healthy ? (aiEngineStatus === 'up' ? 'ok' : 'degraded') : 'error',
      service: 'FinGuard Backend API',
      storage_mode: isPostgresEnabled() ? 'postgres' : 'memory-seeded',
      db: dbStatus,
      ai_engine: aiEngineStatus,
      timestamp: new Date().toISOString(),
    };
  }
}

const typeOrmRoot = isPostgresEnabled()
  ? [
      TypeOrmModule.forRootAsync({
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (config: ConfigService) => {
          const isProd = config.get<string>('NODE_ENV') === 'production';
          const host = config.get<string>('POSTGRES_HOST', isProd ? '' : 'localhost');
          const username = config.get<string>('POSTGRES_USER', isProd ? '' : 'finguard_admin');
          const password = config.get<string>(
            'POSTGRES_PASSWORD',
            isProd ? '' : 'finguard_secret_pass_2026',
          );
          const database = config.get<string>('POSTGRES_DB', isProd ? '' : 'finguard_db');

          if (isProd && (!host || !username || !password || !database)) {
            throw new Error(
              'FATAL: POSTGRES_HOST, POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB must be set when STORAGE_MODE=postgres in production.',
            );
          }

          return {
            type: 'postgres',
            host,
            port: Number(config.get<number>('POSTGRES_PORT', 5432)),
            username,
            password,
            database,
            ssl:
              config.get<string>('POSTGRES_SSL') === 'true'
                ? {
                    rejectUnauthorized:
                      config.get<string>('POSTGRES_SSL_REJECT_UNAUTHORIZED') !== 'false',
                  }
                : false,
            entities: [
              User,
              UserPersona,
              Transaction,
              ScamScan,
              UserDocument,
              IncidentReport,
              AuditLog,
            ],
            // Production luôn tắt synchronize và chạy qua TypeORM Migrations
            synchronize: !isProd && config.get<string>('TYPEORM_SYNCHRONIZE') === 'true',
          };
        },
      }),
    ]
  : [];

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: Number(process.env.RATE_LIMIT_TTL_MS || 60_000),
        limit: Number(process.env.RATE_LIMIT_MAX || 60),
      },
    ]),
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
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(PiiMaskingMiddleware).forRoutes('*');
  }
}
