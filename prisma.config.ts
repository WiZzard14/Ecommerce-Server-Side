import 'dotenv/config';
import { defineConfig } from 'prisma/config';

const datasourceUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;

const baseConfig = {
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
};

// `prisma generate` does not need a live database connection. Keeping the
// datasource optional lets a fresh `npm install`/generate complete before the
// one-time Neon DATABASE_URL setup. Commands that actually access the database
// (migrate/studio/etc.) still receive DATABASE_URL/DIRECT_URL from the dev
// bootstrap or the deployment environment.
export default defineConfig(
  datasourceUrl
    ? {
        ...baseConfig,
        datasource: {
          url: datasourceUrl,
        },
      }
    : baseConfig,
);
