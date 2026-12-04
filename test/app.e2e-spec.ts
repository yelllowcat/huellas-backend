import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { CloudinaryService } from '../src/cloudinary/cloudinary.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Huellas API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const mockCloudinary = {
    uploadImage: jest.fn().mockResolvedValue({
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/huellas/test.jpg',
      publicId: 'huellas/pets/test-pet-id',
    }),
    deleteImage: jest.fn().mockResolvedValue(undefined),
  };

  const userA = {
    fullName: 'Carlos Mendoza',
    email: `carlos.${Date.now()}@huellas.test`,
    phone: '+52 612 123 4567',
    password: 'Password123!',
  };

  const userB = {
    fullName: 'Camila Vega',
    email: `camila.${Date.now()}@huellas.test`,
    phone: '+52 55 1234 5678',
    password: 'Password123!',
  };

  let tokenA = '';
  let tokenB = '';
  let createdPetId = '';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(CloudinaryService)
      .useValue(mockCloudinary)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: [userA.email, userB.email] } },
    });
    await app.close();
  });

  it('GET /health returns ok', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body.status).toBe('ok');
  });

  it('POST /auth/register creates users and rejects duplicate email', async () => {
    const resA = await request(app.getHttpServer())
      .post('/auth/register')
      .send(userA)
      .expect(201);

    expect(resA.body.accessToken).toBeDefined();
    expect(resA.body.user.email).toBe(userA.email);
    expect(resA.body.user.passwordHash).toBeUndefined();
    tokenA = resA.body.accessToken;

    await request(app.getHttpServer())
      .post('/auth/register')
      .send(userA)
      .expect(409);

    const resB = await request(app.getHttpServer())
      .post('/auth/register')
      .send(userB)
      .expect(201);
    tokenB = resB.body.accessToken;
  });

  it('POST /auth/login validates credentials', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: userA.email, password: 'WrongPassword' })
      .expect(401);

    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: userA.email, password: userA.password })
      .expect(201);

    expect(res.body.accessToken).toBeDefined();
  });

  it('GET /auth/me requires JWT and returns profile', async () => {
    await request(app.getHttpServer()).get('/auth/me').expect(401);

    const res = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    expect(res.body.email).toBe(userA.email);
    expect(res.body.phone).toBe(userA.phone);
  });

  it('POST /pets requires JWT + photo and saves Cloudinary URL in Prisma', async () => {
    await request(app.getHttpServer()).post('/pets').expect(401);

    await request(app.getHttpServer())
      .post('/pets')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('name', 'Max')
      .field('species', 'DOG')
      .field('type', 'LOST')
      .field('description', 'Se extravió cerca del Parque Morelos.')
      .expect(400);

    const fakeJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

    const res = await request(app.getHttpServer())
      .post('/pets')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('name', 'Max')
      .field('species', 'DOG')
      .field('type', 'LOST')
      .field('location', 'Col. Centro, Parque Morelos')
      .field('description', 'Se extravió cerca del Parque Morelos.')
      .attach('photo', fakeJpeg, {
        filename: 'max.jpg',
        contentType: 'image/jpeg',
      })
      .expect(201);

    expect(mockCloudinary.uploadImage).toHaveBeenCalledTimes(1);
    expect(res.body.photoUrl).toContain('res.cloudinary.com');
    expect(res.body.location).toBe('Col. Centro, Parque Morelos');
    expect(res.body.user.phone).toBe(userA.phone);
    createdPetId = res.body.id;
  });

  it('GET /pets filters by type and returns detail & mine', async () => {
    const lost = await request(app.getHttpServer())
      .get('/pets?type=LOST&species=DOG&search=Centro')
      .expect(200);
    expect(lost.body.some((p: any) => p.id === createdPetId)).toBe(true);

    const catSearch = await request(app.getHttpServer())
      .get('/pets?species=CAT')
      .expect(200);
    expect(catSearch.body.some((p: any) => p.id === createdPetId)).toBe(false);

    const adoption = await request(app.getHttpServer())
      .get('/pets?type=ADOPTION')
      .expect(200);
    expect(adoption.body.some((p: any) => p.id === createdPetId)).toBe(false);

    const mine = await request(app.getHttpServer())
      .get('/pets/mine')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(mine.body.length).toBe(1);

    const detail = await request(app.getHttpServer())
      .get(`/pets/${createdPetId}`)
      .expect(200);
    expect(detail.body.name).toBe('Max');
  });

  it('PATCH & DELETE /pets/:id enforce author ownership and clean up Cloudinary', async () => {
    await request(app.getHttpServer())
      .patch(`/pets/${createdPetId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ name: 'Otro' })
      .expect(403);

    const updated = await request(app.getHttpServer())
      .patch(`/pets/${createdPetId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ description: 'Actualizado: visto en Parque Morelos.' })
      .expect(200);
    expect(updated.body.description).toContain('Actualizado');

    await request(app.getHttpServer())
      .delete(`/pets/${createdPetId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/pets/${createdPetId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    expect(mockCloudinary.deleteImage).toHaveBeenCalledWith(
      'huellas/pets/test-pet-id',
    );

    await request(app.getHttpServer())
      .get(`/pets/${createdPetId}`)
      .expect(404);
  });

  it('PATCH /auth/me, PATCH /auth/password, and DELETE /auth/me manage account lifecycle', async () => {
    const updatedName = await request(app.getHttpServer())
      .patch('/auth/me')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ fullName: 'Camila Vega Actualizada' })
      .expect(200);
    expect(updatedName.body.fullName).toBe('Camila Vega Actualizada');

    await request(app.getHttpServer())
      .patch('/auth/password')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        currentPassword: 'WrongPassword!',
        newPassword: 'NewPassword456!',
      })
      .expect(400);

    await request(app.getHttpServer())
      .patch('/auth/password')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        currentPassword: userB.password,
        newPassword: 'NewPassword456!',
      })
      .expect(200);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: userB.email, password: 'NewPassword456!' })
      .expect(201);

    await request(app.getHttpServer())
      .delete('/auth/me')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(401);
  });
});
