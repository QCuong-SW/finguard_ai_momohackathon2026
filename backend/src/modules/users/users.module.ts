import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersController } from './users.controller';
import { UserPersona } from './entities/user-persona.entity';
import { isPostgresEnabled } from '../../common/storage/storage.config';

@Module({
  imports: isPostgresEnabled() ? [TypeOrmModule.forFeature([UserPersona])] : [],
  controllers: [UsersController],
})
export class UsersModule {}
