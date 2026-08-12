import type { Server } from 'node:http';
import { app } from './app';
import { env } from './config/env';
import { prisma } from './lib/prisma';

let server: Server | undefined;

async function bootstrap() {
  await prisma.$connect();
  server = app.listen(env.PORT, () => {
    console.log(`API running on http://localhost:${env.PORT}`);
  });
}

async function shutdown(signal: string) {
  console.log(`${signal} received. Shutting down gracefully...`);
  if (server) {
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  } else {
    await prisma.$disconnect();
    process.exit(0);
  }
}

// Vercel imports the Express app as a serverless handler. Local/VM execution starts a listener.
if (!process.env.VERCEL) {
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));

  bootstrap().catch(async (error) => {
    console.error('Failed to start server:', error);
    await prisma.$disconnect();
    process.exit(1);
  });
}

export default app;
