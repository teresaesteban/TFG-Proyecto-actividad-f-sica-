import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { IsIn, IsNumber, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

import { IsNotBlank } from '@/common/validators';

export class UpdateActivityDto {
  @ApiPropertyOptional() @IsOptional() @IsNotBlank({ message: 'El nombre es obligatorio' }) @MaxLength(120) nombre?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(20) unidad?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber({}, { message: 'Debe ser un número' }) valorMin?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsNumber({}, { message: 'Debe ser un número' }) valorMax?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsNumber({}, { message: 'Debe ser un número' }) alertaMin?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsNumber({}, { message: 'Debe ser un número' }) alertaMax?: number | null;
  @ApiPropertyOptional({ enum: ['basico', 'avanzado'] }) @IsOptional() @IsIn(['basico', 'avanzado']) nivel?: 'basico' | 'avanzado';
}

export class CreateActivityDto extends OmitType(UpdateActivityDto, ['nombre'] as const) {
  @ApiProperty({ example: 'salto_horizontal' })
  @Matches(/^[a-z][a-z0-9_]{1,29}$/, { message: 'Clave: solo minúsculas, números y _ (empieza por letra)' })
  clave: string;

  @ApiProperty() @IsNotBlank({ message: 'El nombre es obligatorio' }) @MaxLength(120) nombre: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) descripcion?: string;
}
