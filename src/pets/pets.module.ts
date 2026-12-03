import { Module } from '@nestjs/common';
import { CloudinaryModule } from '../cloudinary/cloudinary.module';
import { PetsController } from './pets.controller';
import { PetsService } from './pets.service';

@Module({
  imports: [CloudinaryModule],
  controllers: [PetsController],
  providers: [PetsService],
})
export class PetsModule {}
