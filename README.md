# Huellas — Backend API

REST API for **Huellas (Bitácora de Mascotas Perdidas y Adopción)** built with **NestJS**, **Prisma ORM**, **PostgreSQL**, **JWT + bcrypt**, and **Cloudinary**.

## Local Development

1. Copy `.env.example` to `.env` and fill in your Cloudinary credentials:
   ```bash
   cp .env.example .env
   ```
2. Start PostgreSQL via Docker Compose:
   ```bash
   docker compose up -d
   ```
3. Install dependencies, run Prisma migrations, and start the server:
   ```bash
   npm install
   npx prisma migrate dev
   npm run start:dev
   ```

## Endpoints

- `GET /health` — Service & DB health check
- `POST /auth/register` — Register (`fullName`, `email`, `phone`, `password`)
- `POST /auth/login` — Login (`email`, `password`)
- `GET /auth/me` — Authenticated user profile (Bearer JWT)
- `GET /pets?type=LOST|ADOPTION` — List pets (optional type filter)
- `GET /pets/mine` — List authenticated user's pets (Bearer JWT)
- `GET /pets/:id` — Pet detail with publisher contact info
- `POST /pets` — Create pet via `multipart/form-data` (`photo`, `name`, `species`, `type`, `description`) (Bearer JWT)
- `PATCH /pets/:id` — Update pet (Bearer JWT, owner only)
- `DELETE /pets/:id` — Delete pet and Cloudinary photo (Bearer JWT, owner only)

## Cloud Deployment (Dokploy / Render / Railway)

Build and run using the included `Dockerfile`. Configure environment variables matching `.env.example`:
`PORT`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_FOLDER`.
