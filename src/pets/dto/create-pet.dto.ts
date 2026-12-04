import { PetType, Species } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreatePetDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'El nombre de la mascota es obligatorio.' })
  @MaxLength(80, { message: 'El nombre no puede superar 80 caracteres.' })
  name!: string;

  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsEnum(Species, {
    message: 'La especie debe ser DOG, CAT u OTHER.',
  })
  species!: Species;

  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsEnum(PetType, {
    message: 'El tipo de publicación debe ser LOST o ADOPTION.',
  })
  type!: PetType;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim().length > 0
      ? value.trim()
      : undefined,
  )
  @IsString()
  @MaxLength(120, {
    message: 'La zona o ubicación no puede superar 120 caracteres.',
  })
  location?: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'La descripción es obligatoria.' })
  @MaxLength(1000, {
    message: 'La descripción no puede superar 1000 caracteres.',
  })
  description!: string;
}
