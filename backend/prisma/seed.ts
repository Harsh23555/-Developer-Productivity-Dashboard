import 'dotenv/config';
import bcrypt from 'bcryptjs';
import {
  PrismaClient,
  ProjectStatus,
  TaskPriority,
  TaskStatus,
  FocusSessionType,
  ActivityType,
  ThemeMode,
} from '@prisma/client';

const prisma = new PrismaClient();

function daysAgo(days: number, hour = 10, minute = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function daysAhead(days: number, hour = 17, minute = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d;
}

async function main() {
  const email = 'demo@devpulse.dev';
  const passwordHash = await bcrypt.hash('DemoPass123!', 12);

  let user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    user = await prisma.user.create({
      data: {
        name: 'Harsh Raj',
        email,
        passwordHash,
        settings: {
          create: {
            theme: ThemeMode.DARK,
            dailyProductivityGoal: 4,
            focusDurationMinutes: 25,
            shortBreakMinutes: 5,
            longBreakMinutes: 15,
            notificationsEnabled: true,
          },
        },
      },
    });
  } else {
    console.log(`Seed user ${email} already exists — skipping duplicate seed.`);
    return;
  }

  // Create realistic developer projects
  const [projApi, projDash, projMobile, projInfra] = await Promise.all([
    prisma.project.create({
      data: {
        userId: user.id,
        name: 'Developer Productivity API',
        description:
          'RESTful Express.js + TypeScript backend backed by PostgreSQL and Prisma ORM with JWT auth, analytics aggregation, and rate limiting.',
        status: ProjectStatus.ACTIVE,
        startDate: daysAgo(28),
        deadline: daysAhead(12),
      },
    }),
    prisma.project.create({
      data: {
        userId: user.id,
        name: 'Analytics Dashboard UI',
        description:
          'Responsive React + TypeScript + Tailwind + Recharts web client featuring Kanban boards, Pomodoro focus mode, calendar views, and productivity charts.',
        status: ProjectStatus.ACTIVE,
        startDate: daysAgo(22),
        deadline: daysAhead(8),
      },
    }),
    prisma.project.create({
      data: {
        userId: user.id,
        name: 'CLI Time Tracker',
        description:
          'Lightweight terminal companion utility for logging work sessions and syncing daily task notes.',
        status: ProjectStatus.ACTIVE,
        startDate: daysAgo(15),
        deadline: daysAhead(24),
      },
    }),
    prisma.project.create({
      data: {
        userId: user.id,
        name: 'Database Schema Migration',
        description:
          'Isolated PostgreSQL schema setup, Prisma migrations, composite indexes, and automated seed pipeline.',
        status: ProjectStatus.COMPLETED,
        startDate: daysAgo(35),
        deadline: daysAgo(10),
      },
    }),
  ]);

  // Create diverse tasks across the past 30 days and upcoming 14 days
  const taskSeeds: Array<{
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    tags: string[];
    projectId: string;
    createdAt: Date;
    dueDate: Date | null;
    completedAt: Date | null;
  }> = [
    // Completed tasks (spread across past 28 days + today)
    {
      title: 'Design PostgreSQL Prisma schema',
      description: 'Define User, Project, Task, WorkSession, FocusSession, Activity, and UserSettings models with indexes.',
      status: TaskStatus.COMPLETED,
      priority: TaskPriority.HIGH,
      tags: ['database', 'prisma'],
      projectId: projInfra.id,
      createdAt: daysAgo(29),
      dueDate: daysAgo(24),
      completedAt: daysAgo(25, 16),
    },
    {
      title: 'Configure isolated dev & test DB schemas',
      description: 'Separate development and automated test suites cleanly via query schema parameters.',
      status: TaskStatus.COMPLETED,
      priority: TaskPriority.MEDIUM,
      tags: ['postgres', 'testing'],
      projectId: projInfra.id,
      createdAt: daysAgo(24),
      dueDate: daysAgo(18),
      completedAt: daysAgo(19, 15),
    },
    {
      title: 'Implement JWT authentication & bcrypt hashing',
      description: 'Add register, login, logout, and /me endpoints using HTTP-only cookies and Authorization header support.',
      status: TaskStatus.COMPLETED,
      priority: TaskPriority.URGENT,
      tags: ['auth', 'security'],
      projectId: projApi.id,
      createdAt: daysAgo(20),
      dueDate: daysAgo(14),
      completedAt: daysAgo(15, 14),
    },
    {
      title: 'Add Zod request validation middleware',
      description: 'Validate request bodies, query params, and route parameters consistently.',
      status: TaskStatus.COMPLETED,
      priority: TaskPriority.HIGH,
      tags: ['api', 'validation'],
      projectId: projApi.id,
      createdAt: daysAgo(17),
      dueDate: daysAgo(12),
      completedAt: daysAgo(12, 17),
    },
    {
      title: 'Build dark-mode design system tokens',
      description: 'Configure Tailwind CSS variables, Inter typography, cards, badges, and glass surface utilities.',
      status: TaskStatus.COMPLETED,
      priority: TaskPriority.MEDIUM,
      tags: ['ui', 'tailwind'],
      projectId: projDash.id,
      createdAt: daysAgo(15),
      dueDate: daysAgo(10),
      completedAt: daysAgo(10, 18),
    },
    {
      title: 'Create project CRUD endpoints & filters',
      description: 'Include computed progress percentages, task counts, and user ownership checks.',
      status: TaskStatus.COMPLETED,
      priority: TaskPriority.HIGH,
      tags: ['backend', 'projects'],
      projectId: projApi.id,
      createdAt: daysAgo(13),
      dueDate: daysAgo(8),
      completedAt: daysAgo(8, 13),
    },
    {
      title: 'Build analytics overview aggregation',
      description: 'Compute productivity score, weekly completion rate, and average task completion hours from real DB data.',
      status: TaskStatus.COMPLETED,
      priority: TaskPriority.HIGH,
      tags: ['analytics', 'sql'],
      projectId: projApi.id,
      createdAt: daysAgo(10),
      dueDate: daysAgo(5),
      completedAt: daysAgo(6, 16),
    },
    {
      title: 'Implement responsive sidebar navigation',
      description: 'Collapsible desktop rail with mobile slide-over drawer and active route indicators.',
      status: TaskStatus.COMPLETED,
      priority: TaskPriority.MEDIUM,
      tags: ['frontend', 'responsive'],
      projectId: projDash.id,
      createdAt: daysAgo(8),
      dueDate: daysAgo(4),
      completedAt: daysAgo(5, 11),
    },
    {
      title: 'Add Recharts productivity visualizations',
      description: 'Wire daily, weekly, monthly trend charts, status donut, and project progress bars.',
      status: TaskStatus.COMPLETED,
      priority: TaskPriority.HIGH,
      tags: ['charts', 'recharts'],
      projectId: projDash.id,
      createdAt: daysAgo(6),
      dueDate: daysAgo(2),
      completedAt: daysAgo(3, 17),
    },
    {
      title: 'Verify work session elapsed-time math',
      description: 'Ensure pause/resume sequences compute exact elapsed seconds without timer drift.',
      status: TaskStatus.COMPLETED,
      priority: TaskPriority.MEDIUM,
      tags: ['timer', 'bugfix'],
      projectId: projMobile.id,
      createdAt: daysAgo(4),
      dueDate: daysAgo(1),
      completedAt: daysAgo(2, 14),
    },
    {
      title: 'Ship API rate limiting & Helmet headers',
      description: 'Protect auth routes against brute force attempts and harden HTTP response headers.',
      status: TaskStatus.COMPLETED,
      priority: TaskPriority.URGENT,
      tags: ['security', 'express'],
      projectId: projApi.id,
      createdAt: daysAgo(3),
      dueDate: daysAgo(0, 18),
      completedAt: daysAgo(1, 15),
    },
    {
      title: 'Wire task Kanban quick status updates',
      description: 'Allow one-click transitions and drag-and-drop between TODO, IN_PROGRESS, COMPLETED, and CANCELLED.',
      status: TaskStatus.COMPLETED,
      priority: TaskPriority.HIGH,
      tags: ['kanban', 'ux'],
      projectId: projDash.id,
      createdAt: daysAgo(2),
      dueDate: daysAgo(0, 20),
      completedAt: daysAgo(0, 11),
    },
    {
      title: 'Seed realistic sample developer activity',
      description: 'Populate initial projects, tasks, sessions, and activities for internship demonstration.',
      status: TaskStatus.COMPLETED,
      priority: TaskPriority.LOW,
      tags: ['seed', 'docs'],
      projectId: projInfra.id,
      createdAt: daysAgo(1),
      dueDate: daysAgo(0, 22),
      completedAt: daysAgo(0, 13),
    },

    // In-progress tasks
    {
      title: 'Optimize calendar month & week grids',
      description: 'Improve responsive cell spacing and add click-to-create modal prefilling the selected date.',
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      tags: ['calendar', 'ui'],
      projectId: projDash.id,
      createdAt: daysAgo(3),
      dueDate: daysAhead(2),
      completedAt: null,
    },
    {
      title: 'Add Playwright end-to-end smoke suite',
      description: 'Cover register, login, project creation, task completion, analytics check, focus timer, and settings.',
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      tags: ['testing', 'playwright'],
      projectId: projApi.id,
      createdAt: daysAgo(2),
      dueDate: daysAhead(3),
      completedAt: null,
    },
    {
      title: 'Build CLI session sync prototype',
      description: 'Accept API token from env and submit local work session records via REST.',
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.MEDIUM,
      tags: ['cli', 'typescript'],
      projectId: projMobile.id,
      createdAt: daysAgo(4),
      dueDate: daysAhead(6),
      completedAt: null,
    },

    // Todo tasks
    {
      title: 'Write comprehensive API documentation',
      description: 'Document every endpoint, payload schema, response shape, and curl example in README.md.',
      status: TaskStatus.TODO,
      priority: TaskPriority.MEDIUM,
      tags: ['docs'],
      projectId: projApi.id,
      createdAt: daysAgo(2),
      dueDate: daysAhead(5),
      completedAt: null,
    },
    {
      title: 'Add custom date-range CSV export spec',
      description: 'Design optional CSV export schema for future enhancement.',
      status: TaskStatus.TODO,
      priority: TaskPriority.LOW,
      tags: ['analytics', 'planning'],
      projectId: projDash.id,
      createdAt: daysAgo(1),
      dueDate: daysAhead(10),
      completedAt: null,
    },
    {
      title: 'Review GitHub OAuth integration blueprint',
      description: 'Document optional read-only GitHub activity hook without enabling unauthenticated access.',
      status: TaskStatus.TODO,
      priority: TaskPriority.LOW,
      tags: ['integrations', 'github'],
      projectId: projApi.id,
      createdAt: daysAgo(1),
      dueDate: daysAhead(14),
      completedAt: null,
    },
    {
      title: 'Audit mobile table overflow breakpoints',
      description: 'Test 375px and 768px viewports across Dashboard, Tasks, Analytics, and Settings pages.',
      status: TaskStatus.TODO,
      priority: TaskPriority.URGENT,
      tags: ['qa', 'mobile'],
      projectId: projDash.id,
      createdAt: daysAgo(0, 9),
      dueDate: daysAhead(1),
      completedAt: null,
    },

    // Cancelled task
    {
      title: 'Prototype legacy polling fallback',
      description: 'Cancelled in favor of TanStack Query automatic cache invalidation.',
      status: TaskStatus.CANCELLED,
      priority: TaskPriority.LOW,
      tags: ['deprecated'],
      projectId: projDash.id,
      createdAt: daysAgo(12),
      dueDate: daysAgo(7),
      completedAt: null,
    },
  ];

  const createdTasks = [];
  for (const t of taskSeeds) {
    const task = await prisma.task.create({
      data: {
        userId: user.id,
        ...t,
      },
    });
    createdTasks.push(task);
  }

  // Create work sessions across the past 14 days
  const workSessionData = [
    { daysAgo: 0, startHour: 9, durationSec: 5400, title: 'Kanban drag-and-drop polish', category: 'Coding', projectId: projDash.id, taskId: createdTasks[11].id },
    { daysAgo: 1, startHour: 10, durationSec: 7200, title: 'Rate limiter & Helmet hardening', category: 'Security', projectId: projApi.id, taskId: createdTasks[10].id },
    { daysAgo: 2, startHour: 14, durationSec: 4800, title: 'Elapsed time math & unit tests', category: 'Testing', projectId: projMobile.id, taskId: createdTasks[9].id },
    { daysAgo: 3, startHour: 11, durationSec: 6300, title: 'Recharts trend visualizations', category: 'Coding', projectId: projDash.id, taskId: createdTasks[8].id },
    { daysAgo: 4, startHour: 15, durationSec: 3900, title: 'Sidebar mobile drawer layout', category: 'UI/UX', projectId: projDash.id, taskId: createdTasks[7].id },
    { daysAgo: 5, startHour: 10, durationSec: 5400, title: 'Analytics formula verification', category: 'Backend', projectId: projApi.id, taskId: createdTasks[6].id },
    { daysAgo: 6, startHour: 13, durationSec: 4500, title: 'Project progress aggregation', category: 'Backend', projectId: projApi.id, taskId: createdTasks[5].id },
    { daysAgo: 8, startHour: 9, durationSec: 6000, title: 'Tailwind dark theme tokens', category: 'UI/UX', projectId: projDash.id, taskId: createdTasks[4].id },
    { daysAgo: 10, startHour: 14, durationSec: 4200, title: 'Zod validation schemas', category: 'Backend', projectId: projApi.id, taskId: createdTasks[3].id },
    { daysAgo: 13, startHour: 10, durationSec: 7500, title: 'JWT cookie authentication flow', category: 'Security', projectId: projApi.id, taskId: createdTasks[2].id },
  ];

  for (const ws of workSessionData) {
    const startTime = daysAgo(ws.daysAgo, ws.startHour);
    const endTime = new Date(startTime.getTime() + ws.durationSec * 1000);
    await prisma.workSession.create({
      data: {
        userId: user.id,
        projectId: ws.projectId,
        taskId: ws.taskId,
        title: ws.title,
        category: ws.category,
        notes: 'Logged developer work session.',
        startTime,
        endTime,
        durationSeconds: ws.durationSec,
      },
    });
  }

  // Create focus (Pomodoro) sessions across past 7 days
  const focusSeeds = [
    { daysAgo: 0, hour: 10, type: FocusSessionType.FOCUS, sec: 1500, projectId: projDash.id, taskId: createdTasks[13].id },
    { daysAgo: 0, hour: 11, type: FocusSessionType.SHORT_BREAK, sec: 300, projectId: projDash.id, taskId: createdTasks[13].id },
    { daysAgo: 0, hour: 12, type: FocusSessionType.FOCUS, sec: 1500, projectId: projApi.id, taskId: createdTasks[14].id },
    { daysAgo: 1, hour: 10, type: FocusSessionType.FOCUS, sec: 1500, projectId: projApi.id, taskId: createdTasks[10].id },
    { daysAgo: 1, hour: 15, type: FocusSessionType.FOCUS, sec: 1500, projectId: projApi.id, taskId: createdTasks[10].id },
    { daysAgo: 2, hour: 14, type: FocusSessionType.FOCUS, sec: 1500, projectId: projMobile.id, taskId: createdTasks[9].id },
    { daysAgo: 3, hour: 11, type: FocusSessionType.FOCUS, sec: 1500, projectId: projDash.id, taskId: createdTasks[8].id },
    { daysAgo: 4, hour: 16, type: FocusSessionType.LONG_BREAK, sec: 900, projectId: projDash.id, taskId: createdTasks[7].id },
    { daysAgo: 5, hour: 10, type: FocusSessionType.FOCUS, sec: 1500, projectId: projApi.id, taskId: createdTasks[6].id },
    { daysAgo: 6, hour: 13, type: FocusSessionType.FOCUS, sec: 1500, projectId: projApi.id, taskId: createdTasks[5].id },
  ];

  for (const fs of focusSeeds) {
    await prisma.focusSession.create({
      data: {
        userId: user.id,
        projectId: fs.projectId,
        taskId: fs.taskId,
        sessionType: fs.type,
        focusDurationSeconds: fs.sec,
        completed: true,
        createdAt: daysAgo(fs.daysAgo, fs.hour),
      },
    });
  }

  // Create activity log entries
  const activitySeeds = [
    { type: ActivityType.PROJECT_CREATED, desc: `Created project "${projApi.name}"`, projectId: projApi.id, daysAgo: 28 },
    { type: ActivityType.PROJECT_CREATED, desc: `Created project "${projDash.name}"`, projectId: projDash.id, daysAgo: 22 },
    { type: ActivityType.PROJECT_UPDATED, desc: `Marked project "${projInfra.name}" as COMPLETED`, projectId: projInfra.id, daysAgo: 10 },
    { type: ActivityType.TASK_COMPLETED, desc: `Completed task "Add Recharts productivity visualizations"`, projectId: projDash.id, taskId: createdTasks[8].id, daysAgo: 3 },
    { type: ActivityType.TASK_COMPLETED, desc: `Completed task "Ship API rate limiting & Helmet headers"`, projectId: projApi.id, taskId: createdTasks[10].id, daysAgo: 1 },
    { type: ActivityType.WORK_SESSION_COMPLETED, desc: `Logged 1h 30m work session on "${projDash.name}"`, projectId: projDash.id, taskId: createdTasks[11].id, daysAgo: 0, hour: 10 },
    { type: ActivityType.FOCUS_SESSION_COMPLETED, desc: `Completed 25m focus session on "${projDash.name}"`, projectId: projDash.id, taskId: createdTasks[13].id, daysAgo: 0, hour: 11 },
    { type: ActivityType.TASK_COMPLETED, desc: `Completed task "Wire task Kanban quick status updates"`, projectId: projDash.id, taskId: createdTasks[11].id, daysAgo: 0, hour: 11 },
    { type: ActivityType.TASK_COMPLETED, desc: `Completed task "Seed realistic sample developer activity"`, projectId: projInfra.id, taskId: createdTasks[12].id, daysAgo: 0, hour: 13 },
  ];

  for (const act of activitySeeds) {
    await prisma.activity.create({
      data: {
        userId: user.id,
        projectId: act.projectId,
        taskId: act.taskId ?? null,
        type: act.type,
        description: act.desc,
        createdAt: daysAgo(act.daysAgo, act.hour ?? 12),
      },
    });
  }

  console.log(`Seeded Developer Productivity Dashboard for demo user: ${email}`);
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
