import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

/** Una fila a importar. Cada fila se valida en el servicio para informar del motivo de rechazo línea a línea. */
export class ImportRow {
  @ApiProperty() idI: number;
  @ApiProperty() prueba: string;
  @ApiProperty({ description: 'Número; admite coma decimal si llega como texto' }) valor: number | string;
  @ApiProperty({ example: '2026-10-15' }) fecha: string;
  @ApiPropertyOptional() observacion?: string;
  /** Línea del fichero de origen (la pone el lector de CSV). */
  linea?: number;
}

export class ImportDto {
  @ApiProperty({ type: [ImportRow] })
  @IsArray({ message: 'registros[] obligatorio' })
  @ArrayMaxSize(5000, { message: 'Como máximo 5000 filas por importación' })
  registros: ImportRow[];
}

export class ImportCsvDto {
  @ApiProperty({ description: 'Contenido del fichero CSV (separado por "," o ";")' })
  @IsString({ message: 'Falta el contenido del CSV' })
  @IsNotEmpty({ message: 'El fichero está vacío' })
  @MaxLength(5_000_000, { message: 'El fichero es demasiado grande (máximo 5 MB)' })
  csv: string;

  @ApiPropertyOptional({ description: 'Solo comprobar, sin guardar nada' })
  @IsOptional()
  simular?: boolean;
}
