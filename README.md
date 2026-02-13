# Remodel Backend (NestJS)

Tile Remodel API with NestJS, Prisma, and Postgres.

## Requirements
- Node 18+
- Postgres 14+

## Setup
```bash
pnpm install
cp .env.example .env
```

Update `DATABASE_URL` if your local Postgres credentials differ.
Set `AI_PROVIDER` to `gemini` or `openai` and add the matching API key in `.env`.

## Prisma
```bash
pnpm prisma:migrate
pnpm prisma:seed
```

## Run
```bash
pnpm dev
```

API available at `http://localhost:4000/api`.
Uploads served from `http://localhost:4000/uploads`.

## Gemini Preview
Selecting a tile triggers a preview render and stores the image under `uploads/`.
