import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { Ctx, Roles } from '@/common/decorators';
import { RequestContext } from '@/common/request-context';
import { PROFILES } from '@/constants/profiles';
import { AssignGroupsDto, CreateTeacherDto, DeactivateTeacherDto } from './dto';
import { TeachersService } from './teachers.service';

@ApiTags('Docentes')
@ApiBearerAuth()
@Roles(PROFILES.PRINCIPAL)
@Controller('docentes')
export class TeachersController {
  constructor(private readonly teachers: TeachersService) {}

  @Get()
  list(@Ctx() ctx: RequestContext) {
    return this.teachers.list(ctx);
  }

  @Post()
  create(@Ctx() ctx: RequestContext, @Body() dto: CreateTeacherDto) {
    return this.teachers.create(ctx, dto);
  }

  @Post(':id/grupos')
  @HttpCode(200)
  assignGroups(@Ctx() ctx: RequestContext, @Param('id', ParseIntPipe) id: number, @Body() dto: AssignGroupsDto) {
    return this.teachers.assignGroups(ctx, id, dto);
  }

  @Post(':id/restablecer-contrasena')
  @HttpCode(200)
  resetPassword(@Ctx() ctx: RequestContext, @Param('id', ParseIntPipe) id: number) {
    return this.teachers.resetPassword(ctx, id);
  }

  @Post(':id/baja')
  @HttpCode(200)
  deactivate(@Ctx() ctx: RequestContext, @Param('id', ParseIntPipe) id: number, @Body() dto: DeactivateTeacherDto) {
    return this.teachers.deactivate(ctx, id, dto);
  }
}
