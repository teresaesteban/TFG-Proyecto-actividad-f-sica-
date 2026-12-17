import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsInt, IsOptional, IsString, MaxLength } from 'class-validator';

import { IsIsoDate, IsNotBlank } from '@/common/validators';

export class CreateProjectDto {
  @ApiProperty() @IsNotBlank({ message: 'El nombre es obligatorio' }) @MaxLength(120) nombre: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000) descripcion?: string;
  @ApiProperty({ example: '2026-09-01' }) @IsIsoDate() fechaInicio: string;
  @ApiPropertyOptional({ example: '2027-06-30' }) @IsOptional() @IsIsoDate() fechaFin?: string;
}

export class UpdateProjectDto {
  @ApiPropertyOptional() @IsOptional() @IsNotBlank({ message: 'El nombre es obligatorio' }) @MaxLength(120) nombre?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000) descripcion?: string;
  @ApiPropertyOptional() @IsOptional() @IsIsoDate() fechaInicio?: string;
  @ApiPropertyOptional() @IsOptional() @IsIsoDate() fechaFin?: string;
}

export class AssignCentersDto {
  @ApiProperty({ type: [Number] })
  @IsArray({ message: 'Debe ser una lista de centros' })
  @ArrayUnique({ message: 'Hay centros repetidos' })
  @IsInt({ each: true, message: 'Centro no válido' })
  centros: number[];
}

export class AssignResearchersDto {
  @ApiProperty({ type: [Number] })
  @IsArray({ message: 'Debe ser una lista de investigadores' })
  @ArrayUnique({ message: 'Hay investigadores repetidos' })
  @IsInt({ each: true, message: 'Investigador no válido' })
  investigadores: number[];
}
