import { PetType } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional } from 'class-validator';

export class FilterPetsDto {
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim().length > 0
      ? value.trim().toUpperCase()
      : undefined,
  )
  @IsEnum(PetType, { message: 'El filtro de tipo debe ser LOST o ADOPTION.' })
  type?: PetType;
}
