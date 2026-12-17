import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { Ctx, Roles } from '@/common/decorators';
import { RequestContext } from '@/common/request-context';
import { PROFILES } from '@/constants/profiles';
import { CreateUserDto } from './dto';
import { UsersService } from './users.service';

@ApiTags('Usuarios')
@ApiBearerAuth()
@Roles(PROFILES.ADMIN)
@Controller('usuarios')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list() {
    return this.users.list();
  }

  /** Alta de Dirección, Investigación o Administración. Devuelve la contraseña inicial (se muestra una sola vez). */
  @Post()
  create(@Ctx() ctx: RequestContext, @Body() dto: CreateUserDto) {
    return this.users.create(ctx, dto);
  }

  @Post(':id/restablecer-contrasena')
  @HttpCode(200)
  resetPassword(@Ctx() ctx: RequestContext, @Param('id', ParseIntPipe) id: number) {
    return this.users.resetPassword(ctx, id);
  }

  @Post(':id/baja')
  @HttpCode(200)
  deactivate(@Ctx() ctx: RequestContext, @Param('id', ParseIntPipe) id: number) {
    return this.users.deactivate(ctx, id);
  }
}
