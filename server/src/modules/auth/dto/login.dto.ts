import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

import { PASSWORD_MIN_LENGTH } from '@/common/utils/password';

export class LoginDto {
  @ApiProperty({ example: 'marta@arafit.test' })
  @IsString({ message: 'Correo obligatorio' })
  @MaxLength(254)
  correo: string;

  @ApiProperty({ example: 'arafit-demo' })
  @IsString({ message: 'Contraseña obligatoria' })
  @MinLength(1, { message: 'Contraseña obligatoria' })
  @MaxLength(200)
  contrasena: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString({ message: 'Contraseña actual obligatoria' })
  @MaxLength(200)
  actual: string;

  @ApiProperty({ minLength: PASSWORD_MIN_LENGTH })
  @IsString({ message: 'Contraseña nueva obligatoria' })
  @MinLength(PASSWORD_MIN_LENGTH, { message: `La contraseña nueva debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres` })
  @MaxLength(200)
  nueva: string;
}

export class ForgotPasswordDto {
  @ApiProperty({ example: 'marta@arafit.test' })
  @IsEmail({}, { message: 'Correo no válido' })
  @MaxLength(254)
  correo: string;
}

export class ResetPasswordDto {
  @ApiProperty({ description: 'Token del enlace recibido por correo' })
  @IsString({ message: 'Enlace no válido' })
  @MinLength(20, { message: 'Enlace no válido' })
  @MaxLength(200)
  token: string;

  @ApiProperty({ minLength: PASSWORD_MIN_LENGTH })
  @IsString({ message: 'Contraseña nueva obligatoria' })
  @MinLength(PASSWORD_MIN_LENGTH, { message: `La contraseña nueva debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres` })
  @MaxLength(200)
  nueva: string;
}
