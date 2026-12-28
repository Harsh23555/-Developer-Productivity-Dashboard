import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { env } from './config/env.js';
import { isLocalStorageMode } from './lib/prisma.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { usersRouter } from './modules/users/users.routes.js';
import { projectsRouter } from './modules/projects/projects.routes.js';
import { tasksRouter } from './modules/tasks/tasks.routes.js';
import { analyticsRouter } from './modules/analytics/analytics.routes.js';
import { workSessionsRouter } from './modules/work-sessions/workSessions.routes.js';
import { focusSessionsRouter } from './modules/focus-sessions/focusSessions.routes.js';
import { activityRouter } from './modules/activity/activity.routes.js';
import { settingsRouter } from './modules/settings/settings.routes.js';
import { integrationsRouter } from './modules/integrations/integrations.routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.corsOrigins.includes(origin) || env.corsOrigins.includes('*')) {
          return callback(null, true);
        }
        // In local development, allow any localhost / 127.0.0.1 Vite port (e.g. 5173, 5174)
        if (!env.isProduction && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  if (!env.isTest) {
    app.use(morgan(env.isProduction ? 'combined' : 'dev'));
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'developer-productivity-dashboard-api',
      storage: isLocalStorageMode ? 'local-json' : 'postgresql',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api', apiLimiter);

  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/projects', projectsRouter);
  app.use('/api/tasks', tasksRouter);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/work-sessions', workSessionsRouter);
  app.use('/api/focus-sessions', focusSessionsRouter);
  app.use('/api/activity', activityRouter);
  app.use('/api/settings', settingsRouter);
  app.use('/api/integrations', integrationsRouter);

  app.use('/api/*', notFoundHandler);
  app.use(errorHandler);

  return app;
}
