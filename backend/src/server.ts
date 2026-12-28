import { env } from './config/env.js';
import { prisma } from './lib/prisma.js';
import { createApp } from './app.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  const mode = process.env.STORAGE_MODE === 'local' ? 'LOCAL JSON STORE (no DB required)' : 'PostgreSQL (Prisma)';
  console.log(`Developer Productivity Dashboard API running on http://localhost:${env.PORT} [${mode}]`);
});

async function shutdown(signal: string) {
  console.log(`\nReceived ${signal}. Closing server gracefully...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
