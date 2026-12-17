import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsIn, IsInt, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';

import { PASSWORD_MIN_LENGTH } from '@/common/utils/password';
import { IsIsoDate, IsNif, IsNotBlank } from '@/common/validators';

export class CreateStudentDto {
  @ApiPropertyOptional({ description: 'Opcional; si se informa, debe ser un NIF/NIE válido' })
  @ValidateIf((o) => !!o.nif)
  @IsNif()
  nif?: string;

  @ApiProperty() @IsNotBlank({ message: 'El nombre es obligatorio' }) @MaxLength(120) nombre: string;
  @ApiProperty() @IsNotBlank({ message: 'El primer apellido es obligatorio' }) @MaxLength(120) apellido1: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) apellido2?: string;
  @ApiProperty({ example: '2014-02-01' }) @IsIsoDate() fechaNac: string;
  @ApiProperty({ enum: ['M', 'F'] }) @IsIn(['M', 'F'], { message: 'Obligatorio' }) sexo: 'M' | 'F';
  @ApiProperty() @IsInt({ message: 'Grupo no válido' }) idGr: number;

  @ApiPropertyOptional({ enum: ['misma', 'otra'], description: 'Respuesta a un aviso de posible duplicado' })
  @IsOptional()
  @IsIn(['misma', 'otra'])
  duplicado?: 'misma' | 'otra';
}

export class ChangeGroupDto {
  @ApiProperty({ description: 'Grupo de destino dentro del mismo centro' })
  @IsInt({ message: 'Grupo no válido' })
  idGr: number;
}

export class TransferDto {
  @ApiProperty({ description: 'Centro de destino' })
  @IsInt({ message: 'Centro no válido' })
  idC: number;

  @ApiProperty({ description: 'Grupo de destino en el centro de destino' })
  @IsInt({ message: 'Grupo no válido' })
  idGr: number;
}

export class LinkFamilyDto {
  @ApiProperty() @IsString({ message: 'Código obligatorio' }) codigo: string;
}

export class RegisterFamilyDto {
  @ApiProperty({ description: 'Código de familia que entrega el centro' })
  @IsString({ message: 'Código obligatorio' })
  @MinLength(4, { message: 'Código obligatorio' })
  @MaxLength(32)
  codigo: string;

  @ApiProperty({ example: 'Familia García' })
  @IsString({ message: 'Nombre obligatorio' })
  @MinLength(2, { message: 'Nombre obligatorio' })
  @MaxLength(120)
  nombre: string;

  @ApiProperty()
  @IsEmail({}, { message: 'Correo no válido' })
  @MaxLength(254)
  correo: string;

  @ApiProperty({ minLength: PASSWORD_MIN_LENGTH })
  @IsString({ message: 'Contraseña obligatoria' })
  @MinLength(PASSWORD_MIN_LENGTH, { message: `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres` })
  @MaxLength(200)
  contrasena: string;
}
