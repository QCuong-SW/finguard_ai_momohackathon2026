import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RagController } from './rag.controller';
import { RagService } from './rag.service';
import { UserDocument } from './entities/user-document.entity';
import { isPostgresEnabled } from '../../common/storage/storage.config';

@Module({
  imports: isPostgresEnabled() ? [TypeOrmModule.forFeature([UserDocument])] : [],
  controllers: [RagController],
  providers: [RagService],
  exports: [RagService],
})
export class RagModule {}
