import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsIn, IsInt, IsString, MaxLength, MinLength, ValidateIf } from 'class-validator';

import { PROFILES } from '@/constants/profiles';

/** Perfiles que da de alta Administración. Docentes los crea Dirección y las familias se registran con su código. */
export const ADMIN_MANAGED_PROFILES = [PROFILES.PRINCIPAL, PROFILES.RESEARCH, PROFILES.ADMIN, PROFILES.EDUCATION_ADMIN] as const;

export class CreateUserDto {
  @ApiProperty({ example: 'Dirección CEIP Ejemplo' })
  @IsString({ message: 'Nombre obligatorio' })
  @MinLength(2, { message: 'Nombre obligatorio' })
  @MaxLength(120)
  nombre: string;

  @ApiProperty()
  @IsEmail({}, { message: 'Correo no válido' })
  @MaxLength(254)
  correo: string;

  @ApiProperty({ enum: ADMIN_MANAGED_PROFILES })
  @IsIn(ADMIN_MANAGED_PROFILES as unknown as string[], { message: 'Perfil no válido' })
  perfil: string;

  @ApiPropertyOptional({ description: 'Obligatorio para Dirección: centro que dirige' })
  @ValidateIf((o) => o.perfil === PROFILES.PRINCIPAL)
  @IsInt({ message: 'Elige el centro' })
  idC?: number;
}
