import { PetType, Species } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class FilterPetsDto {
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim().length > 0
      ? value.trim().toUpperCase()
      : undefined,
  )
  @IsEnum(PetType, { message: 'El filtro de tipo debe ser LOST o ADOPTION.' })
  type?: PetType;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim().length > 0
      ? value.trim().toUpperCase()
      : undefined,
  )
  @IsEnum(Species, {
    message: 'El filtro de especie debe ser DOG, CAT u OTHER.',
  })
  species?: Species;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim().length > 0
      ? value.trim()
      : undefined,
  )
  @IsString()
  @MaxLength(100)
  search?: string;
}
