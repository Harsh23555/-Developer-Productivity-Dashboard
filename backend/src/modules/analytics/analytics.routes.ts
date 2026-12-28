import { Router } from 'express';
import { FocusSessionType, TaskStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { AuthenticatedRequest, requireAuth } from '../../middleware/auth.js';
import { asyncHandler, validateQuery } from '../../middleware/validate.js';

const router = Router();
router.use(requireAuth);

const rangeQuerySchema = z.object({
  range: z.enum(['today', '7d', '30d', 'month', 'custom']).default('7d'),
  from: z.string().optional(),
  to: z.string().optional(),
});

function startOfDay(d: Date): Date {
  const out = new Date(d);
  out.setHours(0, 0, 0, 0);
  return out;
}

function endOfDay(d: Date): Date {
  const out = new Date(d);
  out.setHours(23, 59, 59, 999);
  return out;
}

function formatDateKey(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatShortLabel(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function resolveDateRange(range: string, fromStr?: string, toStr?: string): { start: Date; end: Date; days: number } {
  const now = new Date();
  let start = startOfDay(now);
  let end = endOfDay(now);

  if (range === 'today') {
    start = startOfDay(now);
    end = endOfDay(now);
  } else if (range === '7d') {
    start = startOfDay(new Date(now.getTime() - 6 * 86400000));
    end = endOfDay(now);
  } else if (range === '30d') {
    start = startOfDay(new Date(now.getTime() - 29 * 86400000));
    end = endOfDay(now);
  } else if (range === 'month') {
    start = startOfDay(new Date(now.getFullYear(), now.getMonth(), 1));
    end = endOfDay(now);
  } else if (range === 'custom' && fromStr && toStr) {
    const parsedFrom = new Date(fromStr);
    const parsedTo = new Date(toStr);
    if (!Number.isNaN(parsedFrom.getTime()) && !Number.isNaN(parsedTo.getTime()) && parsedFrom <= parsedTo) {
      start = startOfDay(parsedFrom);
      end = endOfDay(parsedTo);
    }
  }

  const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000));
  return { start, end, days };
}

/**
 * Productivity Score Formula (0–100):
 * - Completion Rate Component (40 pts): completed / (completed + pending non-cancelled) * 40
 * - Daily Goal Attainment (30 pts): min(1, (completedInPeriod / periodDays) / dailyGoal) * 30
 * - Focus & Work Time Consistency (30 pts): min(1, totalLoggedMinutes / (periodDays * 60)) * 30
 */
function calculateProductivityScore(params: {
  completedTotal: number;
  pendingTotal: number;
  completedInPeriod: number;
  periodDays: number;
  dailyGoal: number;
  loggedMinutesInPeriod: number;
}): number {
  const { completedTotal, pendingTotal, completedInPeriod, periodDays, dailyGoal, loggedMinutesInPeriod } = params;
  const activePool = completedTotal + pendingTotal;
  if (activePool === 0 && loggedMinutesInPeriod === 0) return 0;

  const completionPts = activePool > 0 ? (completedTotal / activePool) * 40 : 0;
  const avgDailyCompleted = completedInPeriod / Math.max(1, periodDays);
  const goalPts = Math.min(1, avgDailyCompleted / Math.max(1, dailyGoal)) * 30;
  const targetMinutes = Math.max(1, periodDays) * 60; // 1 hour focused/work baseline per day
  const focusPts = Math.min(1, loggedMinutesInPeriod / targetMinutes) * 30;

  return Math.max(0, Math.min(100, Math.round(completionPts + goalPts + focusPts)));
}

router.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const now = new Date();
    const todayStart = startOfDay(now);
    const todayEnd = endOfDay(now);
    const weekStart = startOfDay(new Date(now.getTime() - 6 * 86400000));
    const prevWeekStart = startOfDay(new Date(now.getTime() - 13 * 86400000));
    const prevWeekEnd = endOfDay(new Date(now.getTime() - 7 * 86400000));

    const [projects, tasks, workSessions, focusSessions, settings] = await Promise.all([
      prisma.project.findMany({ where: { userId }, select: { id: true, status: true, createdAt: true } }),
      prisma.task.findMany({
        where: { userId },
        select: { id: true, status: true, priority: true, createdAt: true, completedAt: true, dueDate: true },
      }),
      prisma.workSession.findMany({
        where: { userId, startTime: { gte: prevWeekStart } },
        select: { durationSeconds: true, startTime: true },
      }),
      prisma.focusSession.findMany({
        where: { userId, completed: true, sessionType: FocusSessionType.FOCUS, createdAt: { gte: prevWeekStart } },
        select: { focusDurationSeconds: true, createdAt: true },
      }),
      prisma.userSettings.findUnique({ where: { userId } }),
    ]);

    const dailyGoal = settings?.dailyProductivityGoal ?? 4;
    const totalProjects = projects.length;
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => t.status === TaskStatus.COMPLETED);
    const pendingTasks = tasks.filter(
      (t) => t.status === TaskStatus.TODO || t.status === TaskStatus.IN_PROGRESS
    );

    const tasksCompletedToday = completedTasks.filter(
      (t) => t.completedAt && t.completedAt >= todayStart && t.completedAt <= todayEnd
    ).length;

    const yesterdayStart = startOfDay(new Date(now.getTime() - 86400000));
    const yesterdayEnd = endOfDay(new Date(now.getTime() - 86400000));
    const tasksCompletedYesterday = completedTasks.filter(
      (t) => t.completedAt && t.completedAt >= yesterdayStart && t.completedAt <= yesterdayEnd
    ).length;

    const completedThisWeek = completedTasks.filter(
      (t) => t.completedAt && t.completedAt >= weekStart && t.completedAt <= todayEnd
    ).length;
    const completedPrevWeek = completedTasks.filter(
      (t) => t.completedAt && t.completedAt >= prevWeekStart && t.completedAt <= prevWeekEnd
    ).length;

    const createdThisWeek = tasks.filter((t) => t.createdAt >= weekStart).length;
    const createdPrevWeek = tasks.filter((t) => t.createdAt >= prevWeekStart && t.createdAt <= prevWeekEnd).length;

    const nonCancelledTotal = completedTasks.length + pendingTasks.length;
    const weeklyCompletionRate =
      createdThisWeek > 0
        ? Math.min(100, Math.round((completedThisWeek / createdThisWeek) * 100))
        : nonCancelledTotal > 0
          ? Math.round((completedTasks.length / nonCancelledTotal) * 100)
          : 0;
    const prevWeeklyCompletionRate =
      createdPrevWeek > 0 ? Math.min(100, Math.round((completedPrevWeek / createdPrevWeek) * 100)) : null;

    // Average completion time in hours (only for completed tasks with completedAt)
    const durationsHours = completedTasks
      .filter((t) => t.completedAt && t.completedAt >= t.createdAt)
      .map((t) => (t.completedAt!.getTime() - t.createdAt.getTime()) / 3600000);
    const avgCompletionTimeHours =
      durationsHours.length > 0
        ? Number((durationsHours.reduce((a, b) => a + b, 0) / durationsHours.length).toFixed(1))
        : 0;

    // Work + focus minutes for this week vs previous week
    const workSecThisWeek = workSessions
      .filter((s) => s.startTime >= weekStart)
      .reduce((acc, s) => acc + s.durationSeconds, 0);
    const focusSecThisWeek = focusSessions
      .filter((s) => s.createdAt >= weekStart)
      .reduce((acc, s) => acc + s.focusDurationSeconds, 0);
    const workSecPrevWeek = workSessions
      .filter((s) => s.startTime >= prevWeekStart && s.startTime <= prevWeekEnd)
      .reduce((acc, s) => acc + s.durationSeconds, 0);
    const focusSecPrevWeek = focusSessions
      .filter((s) => s.createdAt >= prevWeekStart && s.createdAt <= prevWeekEnd)
      .reduce((acc, s) => acc + s.focusDurationSeconds, 0);

    const productivityScore = calculateProductivityScore({
      completedTotal: completedTasks.length,
      pendingTotal: pendingTasks.length,
      completedInPeriod: completedThisWeek,
      periodDays: 7,
      dailyGoal,
      loggedMinutesInPeriod: (workSecThisWeek + focusSecThisWeek) / 60,
    });

    const prevProductivityScore =
      completedPrevWeek > 0 || workSecPrevWeek > 0 || focusSecPrevWeek > 0
        ? calculateProductivityScore({
            completedTotal: completedTasks.length,
            pendingTotal: pendingTasks.length,
            completedInPeriod: completedPrevWeek,
            periodDays: 7,
            dailyGoal,
            loggedMinutesInPeriod: (workSecPrevWeek + focusSecPrevWeek) / 60,
          })
        : null;

    const overdueTasks = pendingTasks.filter((t) => t.dueDate && t.dueDate < todayStart).length;

    res.json({
      overview: {
        totalProjects,
        activeProjects: projects.filter((p) => p.status === 'ACTIVE').length,
        totalTasks,
        completedTasks: completedTasks.length,
        pendingTasks: pendingTasks.length,
        cancelledTasks: tasks.filter((t) => t.status === TaskStatus.CANCELLED).length,
        overdueTasks,
        productivityScore,
        productivityScoreDelta: prevProductivityScore !== null ? productivityScore - prevProductivityScore : null,
        tasksCompletedToday,
        tasksCompletedTodayDelta: tasksCompletedYesterday > 0 ? tasksCompletedToday - tasksCompletedYesterday : null,
        weeklyCompletionRate,
        weeklyCompletionRateDelta:
          prevWeeklyCompletionRate !== null ? weeklyCompletionRate - prevWeeklyCompletionRate : null,
        avgCompletionTimeHours,
        totalWorkHoursThisWeek: Number((workSecThisWeek / 3600).toFixed(1)),
        totalFocusMinutesThisWeek: Math.round(focusSecThisWeek / 60),
        completedThisWeek,
        completedPrevWeek,
        dailyProductivityGoal: dailyGoal,
      },
      formula: {
        description:
          'Score (0–100) = Completion Rate (40 pts) + Daily Goal Attainment (30 pts) + Focus/Work Consistency (30 pts).',
        components: {
          completionRateWeight: 40,
          dailyGoalWeight: 30,
          focusTimeWeight: 30,
        },
      },
    });
  })
);

router.get(
  '/productivity',
  validateQuery(rangeQuerySchema),
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const q = req.query as unknown as z.infer<typeof rangeQuerySchema>;
    const { start, end, days } = resolveDateRange(q.range, q.from, q.to);

    const monthStart = startOfDay(new Date(new Date().getTime() - 29 * 86400000));
    const queryStart = start < monthStart ? start : monthStart;

    const [tasks, workSessions, focusSessions, settings] = await Promise.all([
      prisma.task.findMany({
        where: { userId },
        select: { id: true, status: true, createdAt: true, completedAt: true },
      }),
      prisma.workSession.findMany({
        where: { userId, startTime: { gte: queryStart, lte: end } },
        select: { durationSeconds: true, startTime: true, projectId: true },
      }),
      prisma.focusSession.findMany({
        where: { userId, completed: true, sessionType: FocusSessionType.FOCUS, createdAt: { gte: queryStart, lte: end } },
        select: { focusDurationSeconds: true, createdAt: true, projectId: true },
      }),
      prisma.userSettings.findUnique({ where: { userId } }),
    ]);

    const dailyGoal = settings?.dailyProductivityGoal ?? 4;

    // Daily series for selected date range
    const dailyMap = new Map<
      string,
      { date: string; label: string; completed: number; created: number; workMinutes: number; focusMinutes: number; score: number }
    >();

    const cursor = new Date(start);
    while (cursor <= end) {
      const key = formatDateKey(cursor);
      dailyMap.set(key, {
        date: key,
        label: formatShortLabel(cursor),
        completed: 0,
        created: 0,
        workMinutes: 0,
        focusMinutes: 0,
        score: 0,
      });
      cursor.setDate(cursor.getDate() + 1);
    }

    for (const t of tasks) {
      if (t.completedAt && t.completedAt >= start && t.completedAt <= end) {
        const entry = dailyMap.get(formatDateKey(t.completedAt));
        if (entry) entry.completed += 1;
      }
      if (t.createdAt >= start && t.createdAt <= end) {
        const entry = dailyMap.get(formatDateKey(t.createdAt));
        if (entry) entry.created += 1;
      }
    }

    for (const ws of workSessions) {
      if (ws.startTime >= start && ws.startTime <= end) {
        const entry = dailyMap.get(formatDateKey(ws.startTime));
        if (entry) entry.workMinutes += Math.round(ws.durationSeconds / 60);
      }
    }

    for (const fs of focusSessions) {
      if (fs.createdAt >= start && fs.createdAt <= end) {
        const entry = dailyMap.get(formatDateKey(fs.createdAt));
        if (entry) entry.focusMinutes += Math.round(fs.focusDurationSeconds / 60);
      }
    }

    const daily = Array.from(dailyMap.values()).map((entry) => {
      const goalScore = Math.min(1, entry.completed / Math.max(1, dailyGoal)) * 60;
      const timeScore = Math.min(1, (entry.workMinutes + entry.focusMinutes) / 60) * 40;
      return {
        ...entry,
        score: entry.completed === 0 && entry.workMinutes === 0 && entry.focusMinutes === 0 ? 0 : Math.round(goalScore + timeScore),
      };
    });

    // Weekly buckets (4 trailing weeks from today)
    const weekly = [];
    const now = new Date();
    for (let w = 3; w >= 0; w--) {
      const wStart = startOfDay(new Date(now.getTime() - (w * 7 + 6) * 86400000));
      const wEnd = endOfDay(new Date(now.getTime() - w * 7 * 86400000));
      const completed = tasks.filter(
        (t) => t.completedAt && t.completedAt >= wStart && t.completedAt <= wEnd
      ).length;
      const created = tasks.filter((t) => t.createdAt >= wStart && t.createdAt <= wEnd).length;
      const workMins = workSessions
        .filter((s) => s.startTime >= wStart && s.startTime <= wEnd)
        .reduce((acc, s) => acc + Math.round(s.durationSeconds / 60), 0);
      const focusMins = focusSessions
        .filter((s) => s.createdAt >= wStart && s.createdAt <= wEnd)
        .reduce((acc, s) => acc + Math.round(s.focusDurationSeconds / 60), 0);

      weekly.push({
        week: w === 0 ? 'This week' : `${w}w ago`,
        rangeLabel: `${formatShortLabel(wStart)} - ${formatShortLabel(wEnd)}`,
        completed,
        created,
        workHours: Number((workMins / 60).toFixed(1)),
        focusHours: Number((focusMins / 60).toFixed(1)),
      });
    }

    // Monthly trend (last 6 months)
    const monthly = [];
    for (let m = 5; m >= 0; m--) {
      const mDate = new Date(now.getFullYear(), now.getMonth() - m, 1);
      const mEnd = endOfDay(new Date(now.getFullYear(), now.getMonth() - m + 1, 0));
      const completed = tasks.filter(
        (t) => t.completedAt && t.completedAt >= mDate && t.completedAt <= mEnd
      ).length;
      const created = tasks.filter((t) => t.createdAt >= mDate && t.createdAt <= mEnd).length;
      const completionRate = created > 0 ? Math.min(100, Math.round((completed / created) * 100)) : 0;
      monthly.push({
        month: mDate.toLocaleDateString('en-US', { month: 'short' }),
        completed,
        created,
        completionRate,
      });
    }

    const totalCompletedInRange = daily.reduce((a, d) => a + d.completed, 0);
    const totalCreatedInRange = daily.reduce((a, d) => a + d.created, 0);
    const totalWorkMinutes = daily.reduce((a, d) => a + d.workMinutes, 0);
    const totalFocusMinutes = daily.reduce((a, d) => a + d.focusMinutes, 0);

    const completedAll = tasks.filter((t) => t.status === TaskStatus.COMPLETED).length;
    const pendingAll = tasks.filter(
      (t) => t.status === TaskStatus.TODO || t.status === TaskStatus.IN_PROGRESS
    ).length;

    const score = calculateProductivityScore({
      completedTotal: completedAll,
      pendingTotal: pendingAll,
      completedInPeriod: totalCompletedInRange,
      periodDays: days,
      dailyGoal,
      loggedMinutesInPeriod: totalWorkMinutes + totalFocusMinutes,
    });

    res.json({
      range: { key: q.range, start: start.toISOString(), end: end.toISOString(), days },
      summary: {
        productivityScore: score,
        completedTasks: totalCompletedInRange,
        createdTasks: totalCreatedInRange,
        completionRate:
          totalCreatedInRange > 0
            ? Math.min(100, Math.round((totalCompletedInRange / totalCreatedInRange) * 100))
            : completedAll + pendingAll > 0
              ? Math.round((completedAll / (completedAll + pendingAll)) * 100)
              : 0,
        workHours: Number((totalWorkMinutes / 60).toFixed(1)),
        focusMinutes: totalFocusMinutes,
        dailyProductivityGoal: dailyGoal,
      },
      daily,
      weekly,
      monthly,
      formula:
        'Score (0–100) = (Completion Rate × 40) + (Daily Goal Attainment × 30) + (Focus & Work Consistency × 30).',
    });
  })
);

router.get(
  '/tasks',
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const tasks = await prisma.task.findMany({
      where: { userId },
      select: { status: true, priority: true, dueDate: true, tags: true },
    });

    const statusCounts: Record<string, number> = {
      TODO: 0,
      IN_PROGRESS: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    };
    const priorityCounts: Record<string, number> = {
      LOW: 0,
      MEDIUM: 0,
      HIGH: 0,
      URGENT: 0,
    };
    const tagMap = new Map<string, number>();

    for (const t of tasks) {
      statusCounts[t.status] = (statusCounts[t.status] ?? 0) + 1;
      priorityCounts[t.priority] = (priorityCounts[t.priority] ?? 0) + 1;
      for (const tag of t.tags) {
        tagMap.set(tag, (tagMap.get(tag) ?? 0) + 1);
      }
    }

    const byStatus = [
      { status: 'TODO', label: 'To Do', count: statusCounts.TODO, color: '#64748b' },
      { status: 'IN_PROGRESS', label: 'In Progress', count: statusCounts.IN_PROGRESS, color: '#3b82f6' },
      { status: 'COMPLETED', label: 'Completed', count: statusCounts.COMPLETED, color: '#10b981' },
      { status: 'CANCELLED', label: 'Cancelled', count: statusCounts.CANCELLED, color: '#ef4444' },
    ];

    const byPriority = [
      { priority: 'LOW', label: 'Low', count: priorityCounts.LOW, color: '#64748b' },
      { priority: 'MEDIUM', label: 'Medium', count: priorityCounts.MEDIUM, color: '#6366f1' },
      { priority: 'HIGH', label: 'High', count: priorityCounts.HIGH, color: '#f59e0b' },
      { priority: 'URGENT', label: 'Urgent', count: priorityCounts.URGENT, color: '#ef4444' },
    ];

    const topTags = Array.from(tagMap.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    res.json({
      total: tasks.length,
      byStatus,
      byPriority,
      topTags,
    });
  })
);

router.get(
  '/projects',
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const projects = await prisma.project.findMany({
      where: { userId },
      include: {
        tasks: { select: { status: true } },
        workSessions: { select: { durationSeconds: true } },
        focusSessions: {
          where: { completed: true, sessionType: FocusSessionType.FOCUS },
          select: { focusDurationSeconds: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const projectStats = projects.map((p) => {
      const totalTasks = p.tasks.length;
      const completedTasks = p.tasks.filter((t) => t.status === TaskStatus.COMPLETED).length;
      const activeTasks = p.tasks.filter((t) => t.status !== TaskStatus.CANCELLED).length;
      const pendingTasks = p.tasks.filter(
        (t) => t.status === TaskStatus.TODO || t.status === TaskStatus.IN_PROGRESS
      ).length;
      const progress = activeTasks === 0 ? 0 : Math.round((completedTasks / activeTasks) * 100);
      const workSeconds = p.workSessions.reduce((acc, s) => acc + s.durationSeconds, 0);
      const focusSeconds = p.focusSessions.reduce((acc, s) => acc + s.focusDurationSeconds, 0);

      return {
        id: p.id,
        name: p.name,
        status: p.status,
        deadline: p.deadline,
        totalTasks,
        completedTasks,
        pendingTasks,
        progress,
        workHours: Number((workSeconds / 3600).toFixed(1)),
        focusMinutes: Math.round(focusSeconds / 60),
      };
    });

    res.json({ projects: projectStats });
  })
);

export const analyticsRouter = router;
