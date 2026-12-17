import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';

import { IsIsoDate } from '@/common/validators';

/** Cada elemento se valida individualmente en el servicio: un registro erróneo no debe bloquear el resto de la cola offline. */
export interface SyncItem {
  idCliente: string;
  idI: number;
  idA: number;
  lectura: number;
  fechaLectura: string;
  observacion?: string;
}

export class SyncRecordsDto {
  @ApiProperty({ description: 'Cola de mediciones pendientes del cliente (idempotente por idCliente)' })
  @IsArray({ message: 'registros[] obligatorio' })
  @ArrayMaxSize(5000, { message: 'Demasiadas mediciones en un envío (máximo 5000)' })
  registros: SyncItem[];
}

export class UpdateRecordDto {
  @ApiProperty() @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'Valor no válido' }) lectura: number;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500, { message: 'Máximo 500 caracteres' }) observacion?: string;
}

export type SyncState = 'creado' | 'duplicado' | 'conflicto' | 'rechazado';

export class ListRecordsQueryDto {
  @ApiProperty() @Type(() => Number) @IsInt({ message: 'Grupo no válido' }) @Min(1, { message: 'Grupo no válido' }) grupo: number;
  @ApiProperty() @Type(() => Number) @IsInt({ message: 'Prueba no válida' }) @Min(1, { message: 'Prueba no válida' }) actividad: number;
  @ApiProperty({ example: '2026-10-15' }) @IsIsoDate() fecha: string;
}
