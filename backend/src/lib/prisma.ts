import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { createLocalPrismaStore } from './localStore.js';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const isLocalStorageMode = process.env.STORAGE_MODE === 'local';

export const prisma: PrismaClient = isLocalStorageMode
  ? (createLocalPrismaStore() as unknown as PrismaClient)
  : (globalForPrisma.prisma ??
      new PrismaClient({
        log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
      }));

if (!isLocalStorageMode && process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
