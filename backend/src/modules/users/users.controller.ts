import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { UpdatePersonaDto } from './dto/update-persona.dto';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtPayload } from '../../common/auth/auth.types';

@ApiTags('Users & Persona')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('persona')
  @ApiOperation({ summary: 'Lấy hồ sơ tài chính cá nhân (User Persona) của tài khoản đang đăng nhập' })
  getPersona(@CurrentUser() user: JwtPayload) {
    return this.usersService.getPersona(user.sub);
  }

  @Patch('persona')
  @ApiOperation({ summary: 'Cập nhật hồ sơ tài chính cá nhân (thu nhập, hạn mức chi, quỹ dự phòng)' })
  updatePersona(@CurrentUser() user: JwtPayload, @Body() body: UpdatePersonaDto) {
    return this.usersService.updatePersona(user.sub, body);
  }
}
