import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePetDto } from './dto/create-pet.dto';
import { FilterPetsDto } from './dto/filter-pets.dto';
import { UpdatePetDto } from './dto/update-pet.dto';

const PET_INCLUDE = {
  user: {
    select: {
      id: true,
      fullName: true,
      phone: true,
    },
  },
} as const;

@Injectable()
export class PetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
  ) {}

  findAll(filters?: FilterPetsDto) {
    const where: Prisma.PetWhereInput = {};

    if (filters?.type) {
      where.type = filters.type;
    }

    if (filters?.species) {
      where.species = filters.species;
    }

    if (filters?.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { location: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
        {
          user: {
            fullName: { contains: filters.search, mode: 'insensitive' },
          },
        },
      ];
    }

    return this.prisma.pet.findMany({
      where: Object.keys(where).length > 0 ? where : undefined,
      orderBy: { createdAt: 'desc' },
      include: PET_INCLUDE,
    });
  }

  findMine(userId: string) {
    return this.prisma.pet.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: PET_INCLUDE,
    });
  }

  async findOne(id: string) {
    const pet = await this.prisma.pet.findUnique({
      where: { id },
      include: PET_INCLUDE,
    });

    if (!pet) {
      throw new NotFoundException('La publicación no existe o fue eliminada.');
    }

    return pet;
  }

  async create(
    userId: string,
    dto: CreatePetDto,
    file?: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException(
        'Debes capturar una fotografía con la cámara.',
      );
    }

    const uploaded = await this.cloudinary.uploadImage(file);

    try {
      return await this.prisma.pet.create({
        data: {
          name: dto.name,
          species: dto.species,
          type: dto.type,
          location: dto.location ?? null,
          description: dto.description,
          photoUrl: uploaded.secureUrl,
          photoPublicId: uploaded.publicId,
          userId,
        },
        include: PET_INCLUDE,
      });
    } catch (error) {
      await this.cloudinary.deleteImage(uploaded.publicId);
      throw error;
    }
  }

  async update(id: string, userId: string, dto: UpdatePetDto) {
    const existing = await this.prisma.pet.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });

    if (!existing) {
      throw new NotFoundException('La publicación no existe.');
    }

    if (existing.userId !== userId) {
      throw new ForbiddenException(
        'Solo el autor puede editar esta publicación.',
      );
    }

    return this.prisma.pet.update({
      where: { id },
      data: dto,
      include: PET_INCLUDE,
    });
  }

  async remove(id: string, userId: string) {
    const existing = await this.prisma.pet.findUnique({
      where: { id },
      select: { id: true, userId: true, photoPublicId: true },
    });

    if (!existing) {
      throw new NotFoundException('La publicación no existe.');
    }

    if (existing.userId !== userId) {
      throw new ForbiddenException(
        'Solo el autor puede dar de baja esta publicación.',
      );
    }

    await this.prisma.pet.delete({ where: { id } });
    await this.cloudinary.deleteImage(existing.photoPublicId);

    return { deleted: true, id };
  }
}
