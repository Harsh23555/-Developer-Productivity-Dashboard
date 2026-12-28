import { Router } from 'express';
import { env } from '../../config/env.js';
import { requireAuth } from '../../middleware/auth.js';

const router = Router();
router.use(requireAuth);

// Optional integration discovery endpoint.
// Explicitly reports integrations as NOT_CONNECTED unless authorized credentials are configured.
router.get('/status', (_req, res) => {
  const githubConfigured = Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET);
  res.json({
    integrations: [
      {
        id: 'github',
        name: 'GitHub Activity & PRs',
        description: 'Optional read-only OAuth sync for commits and pull requests.',
        status: githubConfigured ? 'AVAILABLE' : 'NOT_CONFIGURED',
        active: false,
      },
      {
        id: 'vscode',
        name: 'VS Code Extension Bridge',
        description: 'Optional local token bridge for manual editor session sync.',
        status: 'NOT_CONFIGURED',
        active: false,
      },
      {
        id: 'notifications',
        name: 'Browser Notifications',
        description: 'Client-side desktop notifications for Pomodoro session completion.',
        status: 'CLIENT_MANAGED',
        active: true,
      },
    ],
  });
});

export const integrationsRouter = router;
