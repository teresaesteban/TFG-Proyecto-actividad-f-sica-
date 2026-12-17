import { Body, Controller, Get, HttpCode, NotFoundException, Param, ParseIntPipe, Post, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import { Ctx, Public, Roles } from '@/common/decorators';
import { RequestContext } from '@/common/request-context';
import { PROFILES } from '@/constants/profiles';
import { AuthService } from '../auth/auth.service';
import { LoginThrottle } from '../auth/login-throttle';
import { ChangeGroupDto, CreateStudentDto, LinkFamilyDto, RegisterFamilyDto, TransferDto } from './dto';
import { StudentsService } from './students.service';

@ApiTags('Escolares')
@ApiBearerAuth()
@Controller()
export class StudentsController {
  constructor(
    private readonly students: StudentsService,
    private readonly auth: AuthService,
    private readonly throttle: LoginThrottle,
  ) {}

  @Get('grupos')
  @Roles(PROFILES.PRINCIPAL, PROFILES.TEACHER)
  listGroups(@Ctx() ctx: RequestContext) {
    return this.students.listGroups(ctx);
  }

  @Get('escolares')
  @Roles(PROFILES.PRINCIPAL, PROFILES.TEACHER)
  list(@Ctx() ctx: RequestContext, @Query('grupo') grupo?: string) {
    return this.students.list(ctx, grupo ? Number(grupo) : undefined);
  }

  @Post('escolares')
  @Roles(PROFILES.PRINCIPAL)
  create(@Ctx() ctx: RequestContext, @Body() dto: CreateStudentDto, @Res({ passthrough: true }) res: Response) {
    const { status, body } = this.students.create(ctx, dto);
    res.status(status);
    return body;
  }

  @Post('escolares/:id/baja')
  @HttpCode(200)
  @Roles(PROFILES.PRINCIPAL)
  deactivate(@Ctx() ctx: RequestContext, @Param('id', ParseIntPipe) id: number) {
    return this.students.deactivate(ctx, id);
  }

  @Post('escolares/:id/cambiar-grupo')
  @HttpCode(200)
  @Roles(PROFILES.PRINCIPAL)
  changeGroup(@Ctx() ctx: RequestContext, @Param('id', ParseIntPipe) id: number, @Body() dto: ChangeGroupDto) {
    return this.students.changeGroup(ctx, id, dto);
  }

  @Post('escolares/:id/transferir')
  @HttpCode(200)
  @Roles(PROFILES.PRINCIPAL, PROFILES.EDUCATION_ADMIN)
  transfer(@Ctx() ctx: RequestContext, @Param('id', ParseIntPipe) id: number, @Body() dto: TransferDto) {
    return this.students.transfer(ctx, id, dto);
  }

  @Get('escolares/:id/historial')
  @Roles(PROFILES.PRINCIPAL, PROFILES.TEACHER)
  enrollmentHistory(@Ctx() ctx: RequestContext, @Param('id', ParseIntPipe) id: number) {
    return this.students.enrollmentHistory(ctx, id);
  }

  @Post('escolares/:id/codigo-familia')
  @Roles(PROFILES.PRINCIPAL)
  createFamilyCode(@Ctx() ctx: RequestContext, @Param('id', ParseIntPipe) id: number) {
    return this.students.createFamilyCode(ctx, id);
  }

  /** Registro público de una familia con el código del centro. Devuelve la sesión ya abierta. */
  @Public()
  @Post('familia/registro')
  @HttpCode(201)
  registerFamily(@Body() dto: RegisterFamilyDto, @Ctx() ctx: RequestContext) {
    // Freno a probar códigos a ciegas: cuenta los intentos fallidos por IP.
    const key = `registro:${ctx.ip ?? 'sin-ip'}`;
    this.throttle.assertAllowed(key);
    let idU: number;
    try {
      idU = this.students.registerFamily(dto, ctx.ip);
    } catch (error) {
      if (error instanceof NotFoundException) this.throttle.fail(key);
      throw error;
    }
    return this.auth.startSession(idU);
  }

  @Post('familia/vincular')
  @HttpCode(200)
  @Roles(PROFILES.FAMILY)
  linkFamily(@Ctx() ctx: RequestContext, @Body() dto: LinkFamilyDto) {
    return this.students.linkFamily(ctx, dto.codigo);
  }

  @Get('familia/escolares')
  @Roles(PROFILES.FAMILY)
  familyStudents(@Ctx() ctx: RequestContext) {
    return this.students.familyStudents(ctx);
  }
}
