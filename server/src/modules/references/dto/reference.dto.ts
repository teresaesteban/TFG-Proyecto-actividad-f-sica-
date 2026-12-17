import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import { IsNotBlank } from '@/common/validators';

const FINITE = { allowNaN: false, allowInfinity: false };

/** Una fila de la tabla LMS (Cole): valores por prueba, sexo y edad. */
export class ReferenceValueDto {
  @ApiProperty() @IsInt({ message: 'Prueba no válida' }) idA: number;
  @ApiProperty({ enum: ['M', 'F'] }) @IsIn(['M', 'F'], { message: 'El sexo debe ser M o F' }) sexo: 'M' | 'F';
  @ApiProperty({ description: 'Edad en años (admite decimales)' })
  @IsNumber(FINITE, { message: 'Edad no válida' })
  @Min(2, { message: 'La edad mínima de la tabla es 2 años' })
  @Max(25, { message: 'La edad máxima de la tabla es 25 años' })
  edad: number;
  @ApiProperty({ description: 'Asimetría (Box-Cox); puede ser negativa' }) @IsNumber(FINITE, { message: 'L no válida' }) L: number;
  @ApiProperty({ description: 'Mediana: mayor que 0' })
  @IsNumber(FINITE, { message: 'M no válida' })
  @IsPositive({ message: 'M debe ser mayor que 0' })
  M: number;
  @ApiProperty({ description: 'Coeficiente de variación: mayor que 0' })
  @IsNumber(FINITE, { message: 'S no válida' })
  @IsPositive({ message: 'S debe ser mayor que 0' })
  @Max(5, { message: 'S fuera de rango (coeficiente de variación)' })
  S: number;
}

export class CreateReferenceDto {
  @ApiProperty() @IsNotBlank({ message: 'El nombre es obligatorio' }) @MaxLength(120) nombre: string;
  @ApiProperty() @IsNotBlank({ message: 'La versión es obligatoria' }) @MaxLength(40) version: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) fuente?: string;

  @ApiProperty({ type: [ReferenceValueDto] })
  @IsArray({ message: 'Faltan los valores de la tabla' })
  @ArrayNotEmpty({ message: 'Faltan los valores de la tabla' })
  @ArrayMaxSize(20000, { message: 'Demasiadas filas (máximo 20000)' })
  @ValidateNested({ each: true })
  @Type(() => ReferenceValueDto)
  valores: ReferenceValueDto[];
}
