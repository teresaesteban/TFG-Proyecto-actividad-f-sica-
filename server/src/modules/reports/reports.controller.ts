import { Controller, Get, Param, ParseIntPipe, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import { Ctx, Roles } from '@/common/decorators';
import { RequestContext } from '@/common/request-context';
import { PROFILES } from '@/constants/profiles';
import { PdfService } from './pdf.service';
import { ReportsService } from './reports.service';

@ApiTags('Informes')
@ApiBearerAuth()
@Controller()
export class ReportsController {
  constructor(
    private readonly reports: ReportsService,
    private readonly pdf: PdfService,
  ) {}

  @Get('escolares/:id/informe')
  @Roles(PROFILES.FAMILY, PROFILES.PRINCIPAL, PROFILES.TEACHER)
  individual(@Ctx() ctx: RequestContext, @Param('id', ParseIntPipe) id: number, @Query('fecha') fecha?: string) {
    return this.reports.individualFor(ctx, id, fecha, 'leer_informe');
  }

  @Get('escolares/:id/informe.pdf')
  @Roles(PROFILES.FAMILY, PROFILES.PRINCIPAL, PROFILES.TEACHER)
  individualPdf(@Ctx() ctx: RequestContext, @Param('id', ParseIntPipe) id: number, @Res() res: Response, @Query('fecha') fecha?: string) {
    const report = this.reports.individualFor(ctx, id, fecha, 'descargar_pdf');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="informe-${id}.pdf"`);
    this.pdf.individualReport(report).pipe(res);
  }

  @Get('grupos/:id/informe')
  @Roles(PROFILES.PRINCIPAL, PROFILES.TEACHER)
  group(@Ctx() ctx: RequestContext, @Param('id', ParseIntPipe) id: number) {
    return this.reports.group(ctx, id);
  }
}
