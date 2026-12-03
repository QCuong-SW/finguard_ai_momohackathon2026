import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';
import { UserPersona } from './entities/user-persona.entity';
import { isPostgresEnabled } from '../../common/storage/storage.config';

@Module({
  imports: [
    ...(isPostgresEnabled() ? [TypeOrmModule.forFeature([User, UserPersona])] : []),
  ],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
