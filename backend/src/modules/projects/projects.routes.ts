import { Router } from 'express';
import { ProjectStatus, TaskStatus, ActivityType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { notFound } from '../../lib/errors.js';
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
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return new Date(`${val}T12:00:00.000Z`);
    return new Date(val);
  });

const createProjectSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(120),
  description: z.string().trim().max(2000).optional().nullable(),
  status: z.nativeEnum(ProjectStatus).default(ProjectStatus.ACTIVE),
  startDate: optionalDateSchema,
  deadline: optionalDateSchema,
});

const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  status: z.nativeEnum(ProjectStatus).optional(),
  startDate: optionalDateSchema,
  deadline: optionalDateSchema,
});

const listQuerySchema = z.object({
  status: z.nativeEnum(ProjectStatus).optional(),
  search: z.string().trim().optional(),
});

function computeProjectMetrics<T extends { tasks: Array<{ status: TaskStatus }> }>(project: T) {
  const totalTasks = project.tasks.length;
  const completedTasks = project.tasks.filter((t) => t.status === TaskStatus.COMPLETED).length;
  const activeTasks = project.tasks.filter((t) => t.status !== TaskStatus.CANCELLED).length;
  const pendingTasks = project.tasks.filter(
    (t) => t.status === TaskStatus.TODO || t.status === TaskStatus.IN_PROGRESS
  ).length;
  const progress = activeTasks === 0 ? 0 : Math.round((completedTasks / activeTasks) * 100);
  return {
    totalTasks,
    completedTasks,
    pendingTasks,
    progress,
  };
}

router.post(
  '/',
  validateBody(createProjectSchema),
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const data = req.body as z.infer<typeof createProjectSchema>;

    const project = await prisma.project.create({
      data: {
        userId,
        name: data.name,
        description: data.description ?? null,
        status: data.status,
        startDate: data.startDate ?? null,
        deadline: data.deadline ?? null,
      },
      include: {
        tasks: { select: { status: true } },
      },
    });

    await logActivity({
      userId,
      projectId: project.id,
      type: ActivityType.PROJECT_CREATED,
      description: `Created project "${project.name}"`,
    });

    const { tasks, ...rest } = project;
    res.status(201).json({
      project: { ...rest, ...computeProjectMetrics({ tasks }) },
    });
  })
);

router.get(
  '/',
  validateQuery(listQuerySchema),
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const { status, search } = req.query as unknown as z.infer<typeof listQuerySchema>;

    const projects = await prisma.project.findMany({
      where: {
        userId,
        ...(status ? { status } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { description: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        tasks: { select: { status: true } },
        workSessions: { select: { durationSeconds: true } },
      },
      orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
    });

    const result = projects.map(({ tasks, workSessions, ...rest }) => ({
      ...rest,
      ...computeProjectMetrics({ tasks }),
      totalWorkSeconds: workSessions.reduce((acc, s) => acc + s.durationSeconds, 0),
    }));

    res.json({ projects: result });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const id = req.params.id;

    const project = await prisma.project.findFirst({
      where: { id, userId },
      include: {
        tasks: {
          orderBy: [{ status: 'asc' }, { priority: 'desc' }, { createdAt: 'desc' }],
        },
        workSessions: {
          orderBy: { startTime: 'desc' },
          take: 20,
        },
      },
    });

    if (!project) throw notFound('Project not found');

    const metrics = computeProjectMetrics(project);
    const totalWorkSeconds = project.workSessions.reduce((acc, s) => acc + s.durationSeconds, 0);

    res.json({
      project: {
        ...project,
        ...metrics,
        totalWorkSeconds,
      },
    });
  })
);

router.put(
  '/:id',
  validateBody(updateProjectSchema),
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const id = req.params.id;
    const data = req.body as z.infer<typeof updateProjectSchema>;

    const existing = await prisma.project.findFirst({ where: { id, userId } });
    if (!existing) throw notFound('Project not found');

    const updated = await prisma.project.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.startDate !== undefined ? { startDate: data.startDate } : {}),
        ...(data.deadline !== undefined ? { deadline: data.deadline } : {}),
      },
      include: {
        tasks: { select: { status: true } },
      },
    });

    await logActivity({
      userId,
      projectId: updated.id,
      type: ActivityType.PROJECT_UPDATED,
      description:
        data.status && data.status !== existing.status
          ? `Updated project "${updated.name}" status to ${data.status}`
          : `Updated project "${updated.name}"`,
    });

    const { tasks, ...rest } = updated;
    res.json({ project: { ...rest, ...computeProjectMetrics({ tasks }) } });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const id = req.params.id;

    const existing = await prisma.project.findFirst({ where: { id, userId } });
    if (!existing) throw notFound('Project not found');

    await prisma.project.delete({ where: { id } });

    await logActivity({
      userId,
      type: ActivityType.PROJECT_DELETED,
      description: `Deleted project "${existing.name}"`,
    });

    res.json({ message: 'Project deleted successfully', id });
  })
);

export const projectsRouter = router;
