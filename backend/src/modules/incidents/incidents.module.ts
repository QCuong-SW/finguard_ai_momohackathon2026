import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IncidentsController } from './incidents.controller';
import { IncidentsService } from './incidents.service';
import { IncidentReport } from './entities/incident-report.entity';
import { isPostgresEnabled } from '../../common/storage/storage.config';

@Module({
  imports: isPostgresEnabled() ? [TypeOrmModule.forFeature([IncidentReport])] : [],
  controllers: [IncidentsController],
  providers: [IncidentsService],
  exports: [IncidentsService],
})
export class IncidentsModule {}
