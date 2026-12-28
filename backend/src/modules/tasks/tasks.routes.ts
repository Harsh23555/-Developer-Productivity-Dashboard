import { Router } from 'express';
import { Prisma, TaskPriority, TaskStatus, ActivityType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { badRequest, notFound } from '../../lib/errors.js';
import { logActivity } from '../../lib/activity.js';
import { AuthenticatedRequest, requireAuth } from '../../middleware/auth.js';
import { asyncHandler, validateBody, validateQuery } from '../../middleware/validate.js';

const router = Router();
router.use(requireAuth);

const optionalDateSchema = z
  .union([z.string().datetime({ offset: true }), z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal(''), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (!val) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return new Date(`${val}T23:59:59.000Z`);
    return new Date(val);
  });

const tagsSchema = z
  .union([z.array(z.string().trim().min(1).max(32)), z.string()])
  .optional()
  .transform((val) => {
    if (!val) return [];
    const arr = Array.isArray(val) ? val : val.split(',');
    return [...new Set(arr.map((s) => s.trim().toLowerCase()).filter(Boolean))].slice(0, 10);
  });

const createTaskSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(160),
  description: z.string().trim().max(3000).optional().nullable(),
  status: z.nativeEnum(TaskStatus).default(TaskStatus.TODO),
  priority: z.nativeEnum(TaskPriority).default(TaskPriority.MEDIUM),
  dueDate: optionalDateSchema,
  projectId: z.string().trim().optional().nullable().transform((v) => (v ? v : null)),
  tags: tagsSchema,
});

const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(3000).optional().nullable(),
  status: z.nativeEnum(TaskStatus).optional(),
  priority: z.nativeEnum(TaskPriority).optional(),
  dueDate: optionalDateSchema,
  projectId: z.string().trim().optional().nullable().transform((v) => (v === undefined ? undefined : v ? v : null)),
  tags: tagsSchema.optional(),
});

const statusSchema = z.object({
  status: z.nativeEnum(TaskStatus),
});

const listQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: z.nativeEnum(TaskStatus).optional(),
  priority: z.nativeEnum(TaskPriority).optional(),
  projectId: z.string().trim().optional(),
  dueFilter: z.enum(['all', 'today', 'overdue', 'upcoming', 'no_date']).optional(),
  sortBy: z.enum(['createdAt', 'dueDate', 'priority', 'status', 'title']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(20),
});

async function assertProjectOwnership(userId: string, projectId: string | null | undefined) {
  if (!projectId) return;
  const project = await prisma.project.findFirst({ where: { id: projectId, userId }, select: { id: true } });
  if (!project) throw badRequest('Selected project does not exist');
}

router.post(
  '/',
  validateBody(createTaskSchema),
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const data = req.body as z.infer<typeof createTaskSchema>;
    await assertProjectOwnership(userId, data.projectId);

    const task = await prisma.task.create({
      data: {
        userId,
        title: data.title,
        description: data.description ?? null,
        status: data.status,
        priority: data.priority,
        dueDate: data.dueDate ?? null,
        projectId: data.projectId ?? null,
        tags: data.tags ?? [],
        completedAt: data.status === TaskStatus.COMPLETED ? new Date() : null,
      },
      include: { project: { select: { id: true, name: true, status: true } } },
    });

    await logActivity({
      userId,
      projectId: task.projectId,
      taskId: task.id,
      type: task.status === TaskStatus.COMPLETED ? ActivityType.TASK_COMPLETED : ActivityType.TASK_CREATED,
      description: `Created task "${task.title}"`,
    });

    res.status(201).json({ task });
  })
);

router.get(
  '/',
  validateQuery(listQuerySchema),
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const q = req.query as unknown as z.infer<typeof listQuerySchema>;

    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);

    const where: Prisma.TaskWhereInput = { userId };

    if (q.status) where.status = q.status;
    if (q.priority) where.priority = q.priority;
    if (q.projectId) where.projectId = q.projectId;
    if (q.search) {
      where.OR = [
        { title: { contains: q.search, mode: 'insensitive' } },
        { description: { contains: q.search, mode: 'insensitive' } },
        { tags: { has: q.search.toLowerCase() } },
      ];
    }

    if (q.dueFilter === 'today') {
      where.dueDate = { gte: startOfToday, lte: endOfToday };
    } else if (q.dueFilter === 'overdue') {
      where.dueDate = { lt: startOfToday };
      where.status = q.status ?? { in: [TaskStatus.TODO, TaskStatus.IN_PROGRESS] };
    } else if (q.dueFilter === 'upcoming') {
      where.dueDate = { gt: endOfToday };
    } else if (q.dueFilter === 'no_date') {
      where.dueDate = null;
    }

    const orderBy: Prisma.TaskOrderByWithRelationInput = { [q.sortBy]: q.sortOrder };
    const skip = (q.page - 1) * q.limit;

    const [tasks, total] = await Promise.all([
      prisma.task.findMany({
        where,
        include: { project: { select: { id: true, name: true, status: true } } },
        orderBy,
        skip,
        take: q.limit,
      }),
      prisma.task.count({ where }),
    ]);

    res.json({
      tasks,
      pagination: {
        page: q.page,
        limit: q.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / q.limit)),
      },
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const task = await prisma.task.findFirst({
      where: { id: req.params.id, userId },
      include: {
        project: { select: { id: true, name: true, status: true } },
        workSessions: { orderBy: { startTime: 'desc' }, take: 10 },
        focusSessions: { orderBy: { createdAt: 'desc' }, take: 10 },
      },
    });

    if (!task) throw notFound('Task not found');
    res.json({ task });
  })
);

router.put(
  '/:id',
  validateBody(updateTaskSchema),
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const id = req.params.id;
    const data = req.body as z.infer<typeof updateTaskSchema>;

    const existing = await prisma.task.findFirst({ where: { id, userId } });
    if (!existing) throw notFound('Task not found');

    if (data.projectId !== undefined) {
      await assertProjectOwnership(userId, data.projectId);
    }

    let completedAt = existing.completedAt;
    if (data.status !== undefined) {
      if (data.status === TaskStatus.COMPLETED && existing.status !== TaskStatus.COMPLETED) {
        completedAt = new Date();
      } else if (data.status !== TaskStatus.COMPLETED) {
        completedAt = null;
      }
    }

    const updated = await prisma.task.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.status !== undefined ? { status: data.status, completedAt } : {}),
        ...(data.priority !== undefined ? { priority: data.priority } : {}),
        ...(data.dueDate !== undefined ? { dueDate: data.dueDate } : {}),
        ...(data.projectId !== undefined ? { projectId: data.projectId } : {}),
        ...(data.tags !== undefined ? { tags: data.tags } : {}),
      },
      include: { project: { select: { id: true, name: true, status: true } } },
    });

    let activityType: ActivityType = ActivityType.TASK_UPDATED;
    let desc = `Updated task "${updated.title}"`;
    if (data.status === TaskStatus.COMPLETED && existing.status !== TaskStatus.COMPLETED) {
      activityType = ActivityType.TASK_COMPLETED;
      desc = `Completed task "${updated.title}"`;
    } else if (existing.status === TaskStatus.COMPLETED && data.status && data.status !== TaskStatus.COMPLETED) {
      activityType = ActivityType.TASK_REOPENED;
      desc = `Reopened task "${updated.title}"`;
    }

    await logActivity({
      userId,
      projectId: updated.projectId,
      taskId: updated.id,
      type: activityType,
      description: desc,
    });

    res.json({ task: updated });
  })
);

router.patch(
  '/:id/status',
  validateBody(statusSchema),
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const id = req.params.id;
    const { status } = req.body as z.infer<typeof statusSchema>;

    const existing = await prisma.task.findFirst({ where: { id, userId } });
    if (!existing) throw notFound('Task not found');

    const completedAt =
      status === TaskStatus.COMPLETED
        ? existing.status === TaskStatus.COMPLETED && existing.completedAt
          ? existing.completedAt
          : new Date()
        : null;

    const updated = await prisma.task.update({
      where: { id },
      data: { status, completedAt },
      include: { project: { select: { id: true, name: true, status: true } } },
    });

    if (status !== existing.status) {
      let activityType: ActivityType = ActivityType.TASK_UPDATED;
      let description = `Moved task "${updated.title}" to ${status.replace('_', ' ')}`;
      if (status === TaskStatus.COMPLETED) {
        activityType = ActivityType.TASK_COMPLETED;
        description = `Completed task "${updated.title}"`;
      } else if (existing.status === TaskStatus.COMPLETED) {
        activityType = ActivityType.TASK_REOPENED;
        description = `Reopened task "${updated.title}"`;
      }

      await logActivity({
        userId,
        projectId: updated.projectId,
        taskId: updated.id,
        type: activityType,
        description,
      });
    }

    res.json({ task: updated });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const id = req.params.id;

    const existing = await prisma.task.findFirst({ where: { id, userId } });
    if (!existing) throw notFound('Task not found');

    await prisma.task.delete({ where: { id } });

    await logActivity({
      userId,
      projectId: existing.projectId,
      type: ActivityType.TASK_DELETED,
      description: `Deleted task "${existing.title}"`,
    });

    res.json({ message: 'Task deleted successfully', id });
  })
);

export const tasksRouter = router;
