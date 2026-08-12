# SCIC/EJP-13 Backend — v1.7.0

Express.js + TypeScript + Prisma ORM + PostgreSQL REST API with Vercel Blob product-media support.

## Local development

```bash
npm install
npm run dev
```

First run behavior:

1. asks for a PostgreSQL/Neon `DATABASE_URL` if missing;
2. creates local `.env` and JWT secret;
3. derives a Neon direct URL when possible;
4. runs `prisma generate`;
5. runs `prisma migrate deploy`;
6. seeds demo data only when application tables are empty;
7. starts the API watcher on port 5000.

## Product image storage

- External `https://` product image URLs work without extra storage configuration.
- File uploads use a **public Vercel Blob store**.
- Connect a **public Vercel Blob** store to enable file uploads. New Vercel stores can authenticate with OIDC automatically; legacy/manual setups can use `BLOB_READ_WRITE_TOKEN`.
- Accepted formats: JPEG, PNG, WebP, AVIF.
- Maximum: 4 MB per upload, 12 active images per product.

## Vercel

`src/app.ts` default-exports the Express application for Vercel detection. `vercel.json` runs `npm run vercel-build`, which generates Prisma Client, applies migrations, optionally bootstraps the initial production admin, and type-checks the backend.

Production admin variables:

```env
INITIAL_ADMIN_NAME=Store Admin
INITIAL_ADMIN_EMAIL=you@example.com
INITIAL_ADMIN_PASSWORD=strong-unique-password
```

Useful commands:

```bash
npm run dev
npm run build
npm run typecheck
npm run prisma:studio
npm run db:check
npm run db:bootstrap-admin
```

API documentation: `docs/API.md`.

> **v1.6.1 first-run fix:** `npm install` no longer requires `DATABASE_URL`. On a fresh machine, install dependencies first; `npm run dev` then asks once for the Neon PostgreSQL connection string, saves it to `server/.env`, and runs Prisma generate/migrations/seed automatically.

> **v1.7.0 local-start hotfix:** empty optional integration variables (especially `BLOB_READ_WRITE_TOKEN`) no longer stop the API. Vercel Blob is optional locally; external image URLs work without it. Connect Blob to the backend Vercel project for production file uploads.
