import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, Matches } from 'class-validator';

export class ExportQueryDto {
  @ApiPropertyOptional({
    enum: ['csv', 'excel', 'json'],
    default: 'csv',
    description: 'csv: separador "," y punto decimal (R, SPSS, Python). excel: separador ";" y coma decimal (Excel en español).',
  })
  @IsOptional()
  @IsIn(['csv', 'excel', 'json'], { message: 'Formato no válido' })
  formato?: 'csv' | 'excel' | 'json';

  @ApiPropertyOptional({ description: 'IdC separados por comas' })
  @IsOptional()
  @Matches(/^(\d+(,\d+)*)?$/, { message: 'Centros: lista de números separados por comas' })
  centros?: string;

  @ApiPropertyOptional({ description: 'Claves de prueba separadas por comas' })
  @IsOptional()
  @Matches(/^([a-z][a-z0-9_]*(,[a-z][a-z0-9_]*)*)?$/, { message: 'Pruebas: lista de claves separadas por comas' })
  pruebas?: string;

  @ApiPropertyOptional({ example: '2026-2027', description: 'Vacío: todos los cursos' })
  @IsOptional()
  @Matches(/^(\d{4}-\d{4})?$/, { message: 'Escribe el curso como 2026-2027' })
  curso?: string;

  @ApiPropertyOptional({ enum: ['1'], description: 'Solo devuelve el número de filas' })
  @IsOptional()
  @IsIn(['1', ''])
  contar?: string;
}
