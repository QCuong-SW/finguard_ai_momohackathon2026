import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScamController } from './scam.controller';
import { ScamService } from './scam.service';
import { ScamScan } from './entities/scam-scan.entity';
import { isPostgresEnabled } from '../../common/storage/storage.config';

@Module({
  imports: isPostgresEnabled() ? [TypeOrmModule.forFeature([ScamScan])] : [],
  controllers: [ScamController],
  providers: [ScamService],
  exports: [ScamService],
})
export class ScamModule {}
