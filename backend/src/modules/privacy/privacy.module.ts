import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PrivacyController } from './privacy.controller';
import { AuditLog } from './entities/audit-log.entity';
import { isPostgresEnabled } from '../../common/storage/storage.config';

@Module({
  imports: isPostgresEnabled() ? [TypeOrmModule.forFeature([AuditLog])] : [],
  controllers: [PrivacyController],
})
export class PrivacyModule {}
