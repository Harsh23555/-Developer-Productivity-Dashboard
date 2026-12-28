import { Router } from 'express';
import { ActivityType, FocusSessionType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { badRequest } from '../../lib/errors.js';
import { formatDurationCompact, logActivity } from '../../lib/activity.js';
import { AuthenticatedRequest, requireAuth } from '../../middleware/auth.js';
import { asyncHandler, validateBody, validateQuery } from '../../middleware/validate.js';

const router = Router();
router.use(requireAuth);

const createFocusSchema = z.object({
  projectId: z.string().trim().optional().nullable().transform((v) => (v ? v : null)),
  taskId: z.string().trim().optional().nullable().transform((v) => (v ? v : null)),
  sessionType: z.nativeEnum(FocusSessionType).default(FocusSessionType.FOCUS),
  focusDurationSeconds: z.coerce.number().int().min(10).max(14400),
  completed: z.boolean().default(true),
});

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  sessionType: z.nativeEnum(FocusSessionType).optional(),
});

router.post(
  '/',
  validateBody(createFocusSchema),
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const data = req.body as z.infer<typeof createFocusSchema>;

    if (data.projectId) {
      const project = await prisma.project.findFirst({ where: { id: data.projectId, userId }, select: { id: true } });
      if (!project) throw badRequest('Project not found');
    }
    if (data.taskId) {
      const task = await prisma.task.findFirst({ where: { id: data.taskId, userId }, select: { id: true } });
      if (!task) throw badRequest('Task not found');
    }

    const session = await prisma.focusSession.create({
      data: {
        userId,
        projectId: data.projectId ?? null,
        taskId: data.taskId ?? null,
        sessionType: data.sessionType,
        focusDurationSeconds: data.focusDurationSeconds,
        completed: data.completed,
      },
      include: {
        project: { select: { id: true, name: true } },
        task: { select: { id: true, title: true } },
      },
    });

    if (session.completed && session.sessionType === FocusSessionType.FOCUS) {
      const target = session.task?.title || session.project?.name || 'Deep Focus';
      await logActivity({
        userId,
        projectId: session.projectId,
        taskId: session.taskId,
        type: ActivityType.FOCUS_SESSION_COMPLETED,
        description: `Completed ${formatDurationCompact(session.focusDurationSeconds)} focus session on "${target}"`,
      });
    }

    res.status(201).json({ session });
  })
);

router.get(
  '/',
  validateQuery(listQuerySchema),
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const q = req.query as unknown as z.infer<typeof listQuerySchema>;

    const sessions = await prisma.focusSession.findMany({
      where: {
        userId,
        ...(q.sessionType ? { sessionType: q.sessionType } : {}),
      },
      include: {
        project: { select: { id: true, name: true } },
        task: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: q.limit,
    });

    const completedFocus = sessions.filter(
      (s) => s.completed && s.sessionType === FocusSessionType.FOCUS
    );
    const totalFocusSeconds = completedFocus.reduce((acc, s) => acc + s.focusDurationSeconds, 0);

    res.json({
      sessions,
      summary: {
        totalSessions: sessions.length,
        completedFocusCount: completedFocus.length,
        totalFocusSeconds,
      },
    });
  })
);

export const focusSessionsRouter = router;
