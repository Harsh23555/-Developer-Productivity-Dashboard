import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors.js';
import { env } from '../config/env.js';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      ...(err.details !== undefined ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    const fieldErrors = err.flatten().fieldErrors;
    res.status(400).json({
      error: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details: fieldErrors,
    });
    return;
  }

  if (
    err instanceof Prisma.PrismaClientInitializationError ||
    err instanceof Prisma.PrismaClientRustPanicError
  ) {
    res.status(503).json({
      error: 'Database is currently unreachable. Please check your PostgreSQL connection or DNS settings and try again.',
      code: 'DATABASE_UNAVAILABLE',
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({
        error: 'A record with this unique value already exists',
        code: 'CONFLICT',
      });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({
        error: 'Requested record was not found',
        code: 'NOT_FOUND',
      });
      return;
    }
    if (err.code === 'P2003') {
      res.status(400).json({
        error: 'Invalid related resource reference',
        code: 'FOREIGN_KEY_ERROR',
      });
      return;
    }
  }

  if (!env.isTest) {
    console.error('Unhandled API error:', err);
  }

  res.status(500).json({
    error: env.isProduction ? 'Internal server error' : err instanceof Error ? err.message : 'Internal server error',
    code: 'INTERNAL_ERROR',
  });
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error: 'API endpoint not found',
    code: 'ROUTE_NOT_FOUND',
  });
}
