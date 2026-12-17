import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { Ctx, Roles } from '@/common/decorators';
import { RequestContext } from '@/common/request-context';
import { PROFILES } from '@/constants/profiles';
import { ListRecordsQueryDto, SyncRecordsDto, UpdateRecordDto } from './dto';
import { RecordsService } from './records.service';

@ApiTags('Mediciones')
@ApiBearerAuth()
@Roles(PROFILES.TEACHER)
@Controller()
export class RecordsController {
  constructor(private readonly records: RecordsService) {}

  @Get('bootstrap')
  bootstrap(@Ctx() ctx: RequestContext) {
    return this.records.bootstrap(ctx);
  }

  @Post('registros/sync')
  @HttpCode(200)
  sync(@Ctx() ctx: RequestContext, @Body() dto: SyncRecordsDto) {
    return this.records.sync(ctx, dto.registros);
  }

  @Get('registros/conflictos')
  conflicts(@Ctx() ctx: RequestContext) {
    return this.records.conflicts(ctx);
  }

  @Post('registros/:id/validar')
  @HttpCode(200)
  validate(@Ctx() ctx: RequestContext, @Param('id', ParseIntPipe) id: number) {
    return this.records.validate(ctx, id);
  }

  @Get('registros')
  list(@Ctx() ctx: RequestContext, @Query() query: ListRecordsQueryDto) {
    return this.records.list(ctx, query.grupo, query.actividad, query.fecha);
  }

  @Put('registros/:id')
  @HttpCode(200)
  update(@Ctx() ctx: RequestContext, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateRecordDto) {
    return this.records.update(ctx, id, dto);
  }
}
