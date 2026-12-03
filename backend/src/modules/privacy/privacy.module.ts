import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PrivacyController } from './privacy.controller';
import { PrivacyService } from './privacy.service';
import { AuditLog } from './entities/audit-log.entity';
import { isPostgresEnabled } from '../../common/storage/storage.config';

@Global()
@Module({
  imports: isPostgresEnabled() ? [TypeOrmModule.forFeature([AuditLog])] : [],
  controllers: [PrivacyController],
  providers: [PrivacyService],
  exports: [PrivacyService],
})
export class PrivacyModule {}
