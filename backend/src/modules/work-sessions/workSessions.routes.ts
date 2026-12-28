import { Router } from 'express';
import { ActivityType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { badRequest, notFound } from '../../lib/errors.js';
import { formatDurationCompact, logActivity } from '../../lib/activity.js';
import { AuthenticatedRequest, requireAuth } from '../../middleware/auth.js';
import { asyncHandler, validateBody, validateQuery } from '../../middleware/validate.js';

const router = Router();
router.use(requireAuth);

const createSessionSchema = z.object({
  projectId: z.string().trim().optional().nullable().transform((v) => (v ? v : null)),
  taskId: z.string().trim().optional().nullable().transform((v) => (v ? v : null)),
  title: z.string().trim().max(160).optional().nullable(),
  category: z.string().trim().min(1).max(40).default('Coding'),
  notes: z.string().trim().max(2000).optional().nullable(),
  startTime: z.string().datetime({ offset: true }).or(z.string().min(1)),
  endTime: z.string().datetime({ offset: true }).or(z.string().min(1)).optional().nullable(),
  durationSeconds: z.coerce.number().int().min(0).max(86400 * 7).optional(),
});

const updateSessionSchema = z.object({
  projectId: z.string().trim().optional().nullable().transform((v) => (v === undefined ? undefined : v ? v : null)),
  taskId: z.string().trim().optional().nullable().transform((v) => (v === undefined ? undefined : v ? v : null)),
  title: z.string().trim().max(160).optional().nullable(),
  category: z.string().trim().min(1).max(40).optional(),
  notes: z.string().trim().max(2000).optional().nullable(),
  startTime: z.string().optional(),
  endTime: z.string().optional().nullable(),
  durationSeconds: z.coerce.number().int().min(0).max(86400 * 7).optional(),
});

const listQuerySchema = z.object({
  projectId: z.string().trim().optional(),
  taskId: z.string().trim().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

async function assertRelations(userId: string, projectId?: string | null, taskId?: string | null) {
  if (projectId) {
    const project = await prisma.project.findFirst({ where: { id: projectId, userId }, select: { id: true } });
    if (!project) throw badRequest('Project not found');
  }
  if (taskId) {
    const task = await prisma.task.findFirst({ where: { id: taskId, userId }, select: { id: true } });
    if (!task) throw badRequest('Task not found');
  }
}

router.post(
  '/',
  validateBody(createSessionSchema),
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const data = req.body as z.infer<typeof createSessionSchema>;
    await assertRelations(userId, data.projectId, data.taskId);

    const startTime = new Date(data.startTime);
    if (Number.isNaN(startTime.getTime())) throw badRequest('Invalid startTime');

    let endTime: Date | null = null;
    if (data.endTime) {
      endTime = new Date(data.endTime);
      if (Number.isNaN(endTime.getTime())) throw badRequest('Invalid endTime');
      if (endTime.getTime() < startTime.getTime()) {
        throw badRequest('endTime cannot be before startTime');
      }
    }

    const durationSeconds =
      data.durationSeconds !== undefined
        ? data.durationSeconds
        : endTime
          ? Math.max(0, Math.round((endTime.getTime() - startTime.getTime()) / 1000))
          : 0;

    if (!endTime && durationSeconds > 0) {
      endTime = new Date(startTime.getTime() + durationSeconds * 1000);
    }

    const session = await prisma.workSession.create({
      data: {
        userId,
        projectId: data.projectId ?? null,
        taskId: data.taskId ?? null,
        title: data.title ?? null,
        category: data.category,
        notes: data.notes ?? null,
        startTime,
        endTime,
        durationSeconds,
      },
      include: {
        project: { select: { id: true, name: true } },
        task: { select: { id: true, title: true } },
      },
    });

    const label = session.title || session.project?.name || session.category;
    await logActivity({
      userId,
      projectId: session.projectId,
      taskId: session.taskId,
      type: ActivityType.WORK_SESSION_COMPLETED,
      description: `Logged ${formatDurationCompact(session.durationSeconds)} work session — ${label}`,
    });

    res.status(201).json({ session });
  })
);

router.get(
  '/',
  validateQuery(listQuerySchema),
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const q = req.query as unknown as z.infer<typeof listQuerySchema>;

    const sessions = await prisma.workSession.findMany({
      where: {
        userId,
        ...(q.projectId ? { projectId: q.projectId } : {}),
        ...(q.taskId ? { taskId: q.taskId } : {}),
        ...(q.from || q.to
          ? {
              startTime: {
                ...(q.from ? { gte: new Date(q.from) } : {}),
                ...(q.to ? { lte: new Date(q.to) } : {}),
              },
            }
          : {}),
      },
      include: {
        project: { select: { id: true, name: true } },
        task: { select: { id: true, title: true } },
      },
      orderBy: { startTime: 'desc' },
      take: q.limit,
    });

    const totalSeconds = sessions.reduce((acc, s) => acc + s.durationSeconds, 0);

    res.json({
      sessions,
      summary: {
        count: sessions.length,
        totalSeconds,
      },
    });
  })
);

router.put(
  '/:id',
  validateBody(updateSessionSchema),
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const id = req.params.id;
    const data = req.body as z.infer<typeof updateSessionSchema>;

    const existing = await prisma.workSession.findFirst({ where: { id, userId } });
    if (!existing) throw notFound('Work session not found');

    await assertRelations(
      userId,
      data.projectId !== undefined ? data.projectId : undefined,
      data.taskId !== undefined ? data.taskId : undefined
    );

    const startTime = data.startTime ? new Date(data.startTime) : existing.startTime;
    const endTime =
      data.endTime !== undefined ? (data.endTime ? new Date(data.endTime) : null) : existing.endTime;

    if (endTime && endTime.getTime() < startTime.getTime()) {
      throw badRequest('endTime cannot be before startTime');
    }

    const durationSeconds =
      data.durationSeconds !== undefined
        ? data.durationSeconds
        : endTime
          ? Math.max(0, Math.round((endTime.getTime() - startTime.getTime()) / 1000))
          : existing.durationSeconds;

    const session = await prisma.workSession.update({
      where: { id },
      data: {
        ...(data.projectId !== undefined ? { projectId: data.projectId } : {}),
        ...(data.taskId !== undefined ? { taskId: data.taskId } : {}),
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        startTime,
        endTime,
        durationSeconds,
      },
      include: {
        project: { select: { id: true, name: true } },
        task: { select: { id: true, title: true } },
      },
    });

    res.json({ session });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const existing = await prisma.workSession.findFirst({ where: { id: req.params.id, userId } });
    if (!existing) throw notFound('Work session not found');

    await prisma.workSession.delete({ where: { id: existing.id } });
    res.json({ message: 'Work session deleted', id: existing.id });
  })
);

export const workSessionsRouter = router;
