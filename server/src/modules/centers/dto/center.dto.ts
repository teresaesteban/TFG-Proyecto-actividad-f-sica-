import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

import { IsNotBlank } from '@/common/validators';

export class CreateCenterDto {
  @ApiProperty({ example: '50000001', description: 'Código oficial del centro (8 cifras)' })
  @Matches(/^\d{8}$/, { message: 'El código de centro tiene 8 cifras' })
  codigoCentro: string;

  @ApiProperty() @IsNotBlank({ message: 'El nombre es obligatorio' }) @MaxLength(120) nombre: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) descripcion?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) localidad?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) provincia?: string;
}
