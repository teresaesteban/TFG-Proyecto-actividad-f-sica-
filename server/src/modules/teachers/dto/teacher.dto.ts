import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsEmail, IsInt, IsOptional, IsString, MaxLength } from 'class-validator';

import { IsNif, IsNotBlank } from '@/common/validators';

export class CreateTeacherDto {
  @ApiProperty({ example: '12345678Z' }) @IsNif() nif: string;
  @ApiProperty() @IsNotBlank({ message: 'El nombre es obligatorio' }) @MaxLength(120) nombre: string;
  @ApiProperty() @IsEmail({}, { message: 'Correo no válido' }) @MaxLength(254) correo: string;
  @ApiProperty() @IsNotBlank({ message: 'El primer apellido es obligatorio' }) @MaxLength(120) apellido1: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) apellido2?: string;
}

export class DeactivateTeacherDto {
  @ApiPropertyOptional({ description: 'IdPA del docente que recibe los registros (RF-01.3)' })
  @IsOptional()
  @IsInt()
  traspasarA?: number;
}

export class AssignGroupsDto {
  @ApiProperty({ description: 'Lista de IdGr a los que el docente tiene acceso', type: [Number] })
  @IsArray({ message: 'Debe ser una lista de grupos' })
  @ArrayUnique({ message: 'Hay grupos repetidos' })
  @IsInt({ each: true, message: 'Cada grupo debe ser un entero' })
  grupos: number[];
}
