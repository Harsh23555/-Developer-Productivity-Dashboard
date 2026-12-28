import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';

type AnyRecord = Record<string, any>;

interface StoreData {
  users: AnyRecord[];
  settings: AnyRecord[];
  projects: AnyRecord[];
  tasks: AnyRecord[];
  workSessions: AnyRecord[];
  focusSessions: AnyRecord[];
  activities: AnyRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'local-db.json');

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

function reviveDates(_key: string, value: unknown): unknown {
  if (typeof value === 'string' && ISO_DATE_RE.test(value)) {
    return new Date(value);
  }
  return value;
}

function matchesWhere(item: AnyRecord, where: AnyRecord = {}): boolean {
  for (const [key, cond] of Object.entries(where)) {
    if (cond === undefined) continue;
    if (key === 'OR' && Array.isArray(cond)) {
      if (!cond.some((sub) => matchesWhere(item, sub))) return false;
      continue;
    }
    if (key === 'NOT') {
      if (matchesWhere(item, cond)) return false;
      continue;
    }
    const val = item[key];
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      if ('in' in cond) {
        if (!cond.in.includes(val)) return false;
        continue;
      }
      if ('contains' in cond) {
        const hay = String(val ?? '');
        const needle = String(cond.contains);
        if (cond.mode === 'insensitive') {
          if (!hay.toLowerCase().includes(needle.toLowerCase())) return false;
        } else if (!hay.includes(needle)) {
          return false;
        }
        continue;
      }
      if ('has' in cond) {
        if (!Array.isArray(val) || !val.includes(cond.has)) return false;
        continue;
      }
      if ('gte' in cond && !(val instanceof Date && val >= cond.gte)) return false;
      if ('lte' in cond && !(val instanceof Date && val <= cond.lte)) return false;
      if ('lt' in cond && !(val instanceof Date && val < cond.lt)) return false;
      if ('gt' in cond && !(val instanceof Date && val > cond.gt)) return false;
      continue;
    }
    if (val !== cond) return false;
  }
  return true;
}

function projectSelect(item: AnyRecord, select?: AnyRecord): AnyRecord {
  if (!select) return { ...item };
  const out: AnyRecord = {};
  for (const [k, v] of Object.entries(select)) {
    if (v === true) out[k] = item[k];
  }
  return out;
}

function sortRecords(list: AnyRecord[], orderBy?: AnyRecord | AnyRecord[]): AnyRecord[] {
  if (!orderBy) return list;
  const rules = Array.isArray(orderBy) ? orderBy : [orderBy];
  return [...list].sort((a, b) => {
    for (const rule of rules) {
      const [field, dir] = Object.entries(rule)[0] as [string, string];
      const av = a[field] instanceof Date ? a[field].getTime() : String(a[field] ?? '');
      const bv = b[field] instanceof Date ? b[field].getTime() : String(b[field] ?? '');
      if (av < bv) return dir === 'asc' ? -1 : 1;
      if (av > bv) return dir === 'asc' ? 1 : -1;
    }
    return 0;
  });
}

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

function buildDemoSeed(): StoreData {
  const userId = 'demo-user-local';
  const now = new Date();
  const passwordHash = bcrypt.hashSync('DemoPass123!', 10);

  const projApi = {
    id: 'proj-api',
    userId,
    name: 'Developer Productivity API',
    description: 'RESTful Express.js + TypeScript backend with auth, validation, rate limiting, and analytics aggregation.',
    status: 'ACTIVE',
    startDate: daysAgo(28),
    deadline: daysAhead(12),
    createdAt: daysAgo(28),
    updatedAt: daysAgo(0, 10),
  };
  const projDash = {
    id: 'proj-dash',
    userId,
    name: 'Analytics Dashboard UI',
    description: 'Responsive React + TypeScript + Tailwind + Recharts client with Kanban, Calendar, and Focus Mode.',
    status: 'ACTIVE',
    startDate: daysAgo(22),
    deadline: daysAhead(8),
    createdAt: daysAgo(22),
    updatedAt: daysAgo(0, 11),
  };
  const projCli = {
    id: 'proj-cli',
    userId,
    name: 'CLI Time Tracker',
    description: 'Lightweight terminal utility for logging coding sessions and syncing notes.',
    status: 'ACTIVE',
    startDate: daysAgo(15),
    deadline: daysAhead(24),
    createdAt: daysAgo(15),
    updatedAt: daysAgo(2, 14),
  };
  const projSchema = {
    id: 'proj-schema',
    userId,
    name: 'Database Schema Migration',
    description: 'Prisma models, composite indexes, migrations, and seed script.',
    status: 'COMPLETED',
    startDate: daysAgo(35),
    deadline: daysAgo(10),
    createdAt: daysAgo(35),
    updatedAt: daysAgo(10, 16),
  };

  const projects = [projApi, projDash, projCli, projSchema];

  const tasks = [
    { id: 't-1', userId, projectId: projSchema.id, title: 'Design Prisma schema & indexes', description: 'Define User, Project, Task, WorkSession, FocusSession, Activity, and UserSettings.', status: 'COMPLETED', priority: 'HIGH', tags: ['database', 'prisma'], createdAt: daysAgo(29), dueDate: daysAgo(24), completedAt: daysAgo(25, 16), updatedAt: daysAgo(25, 16) },
    { id: 't-2', userId, projectId: projApi.id, title: 'Implement JWT auth & bcrypt hashing', description: 'Register, login, logout, and /me endpoints with HTTP-only cookies and Bearer tokens.', status: 'COMPLETED', priority: 'URGENT', tags: ['auth', 'security'], createdAt: daysAgo(20), dueDate: daysAgo(14), completedAt: daysAgo(15, 14), updatedAt: daysAgo(15, 14) },
    { id: 't-3', userId, projectId: projApi.id, title: 'Add Zod request validation middleware', description: 'Validate bodies and query parameters consistently.', status: 'COMPLETED', priority: 'HIGH', tags: ['api', 'validation'], createdAt: daysAgo(17), dueDate: daysAgo(12), completedAt: daysAgo(12, 17), updatedAt: daysAgo(12, 17) },
    { id: 't-4', userId, projectId: projDash.id, title: 'Build dark-mode design system tokens', description: 'Configure Tailwind CSS variables, typography, glass cards, and autofill styling.', status: 'COMPLETED', priority: 'MEDIUM', tags: ['ui', 'tailwind'], createdAt: daysAgo(15), dueDate: daysAgo(10), completedAt: daysAgo(10, 18), updatedAt: daysAgo(10, 18) },
    { id: 't-5', userId, projectId: projApi.id, title: 'Create project CRUD & progress calculation', description: 'Compute progress percentage, completed counts, and pending counts.', status: 'COMPLETED', priority: 'HIGH', tags: ['backend', 'projects'], createdAt: daysAgo(13), dueDate: daysAgo(8), completedAt: daysAgo(8, 13), updatedAt: daysAgo(8, 13) },
    { id: 't-6', userId, projectId: projApi.id, title: 'Build analytics overview aggregation', description: 'Compute productivity score, weekly completion rate, and average task duration.', status: 'COMPLETED', priority: 'HIGH', tags: ['analytics'], createdAt: daysAgo(10), dueDate: daysAgo(5), completedAt: daysAgo(6, 16), updatedAt: daysAgo(6, 16) },
    { id: 't-7', userId, projectId: projDash.id, title: 'Add Recharts productivity visualizations', description: 'Daily score, weekly completion, monthly trend, status donut, project progress, and workload.', status: 'COMPLETED', priority: 'HIGH', tags: ['charts', 'recharts'], createdAt: daysAgo(6), dueDate: daysAgo(2), completedAt: daysAgo(3, 17), updatedAt: daysAgo(3, 17) },
    { id: 't-8', userId, projectId: projCli.id, title: 'Verify work session elapsed-time math', description: 'Wall-clock pause/resume accumulator without drift.', status: 'COMPLETED', priority: 'MEDIUM', tags: ['timer'], createdAt: daysAgo(4), dueDate: daysAgo(1), completedAt: daysAgo(2, 14), updatedAt: daysAgo(2, 14) },
    { id: 't-9', userId, projectId: projApi.id, title: 'Ship API rate limiting & Helmet headers', description: 'Protect auth routes and harden HTTP response headers.', status: 'COMPLETED', priority: 'URGENT', tags: ['security', 'express'], createdAt: daysAgo(3), dueDate: daysAgo(0, 18), completedAt: daysAgo(1, 15), updatedAt: daysAgo(1, 15) },
    { id: 't-10', userId, projectId: projDash.id, title: 'Wire Kanban drag-and-drop status updates', description: 'Move tasks seamlessly between To Do, In Progress, Completed, and Cancelled.', status: 'COMPLETED', priority: 'HIGH', tags: ['kanban', 'ux'], createdAt: daysAgo(2), dueDate: daysAgo(0, 20), completedAt: daysAgo(0, 11), updatedAt: daysAgo(0, 11) },
    { id: 't-11', userId, projectId: projDash.id, title: 'Polish calendar month & week views', description: 'Click any date to schedule a task or click a task for details.', status: 'IN_PROGRESS', priority: 'HIGH', tags: ['calendar', 'ui'], createdAt: daysAgo(3), dueDate: daysAhead(2), completedAt: null, updatedAt: daysAgo(0, 12) },
    { id: 't-12', userId, projectId: projApi.id, title: 'Run Playwright E2E smoke suite', description: 'Verify register, login, project/task CRUD, analytics, focus timer, and settings.', status: 'IN_PROGRESS', priority: 'HIGH', tags: ['testing', 'e2e'], createdAt: daysAgo(2), dueDate: daysAhead(3), completedAt: null, updatedAt: daysAgo(0, 13) },
    { id: 't-13', userId, projectId: projCli.id, title: 'Build CLI session sync prototype', description: 'Submit local sessions via REST API.', status: 'IN_PROGRESS', priority: 'MEDIUM', tags: ['cli'], createdAt: daysAgo(4), dueDate: daysAhead(6), completedAt: null, updatedAt: daysAgo(1, 11) },
    { id: 't-14', userId, projectId: projApi.id, title: 'Write comprehensive README docs', description: 'Document API routes, formula, architecture, and setup.', status: 'TODO', priority: 'MEDIUM', tags: ['docs'], createdAt: daysAgo(2), dueDate: daysAhead(5), completedAt: null, updatedAt: daysAgo(2) },
    { id: 't-15', userId, projectId: projDash.id, title: 'Audit mobile table breakpoints', description: 'Verify responsive layouts at 375px and 768px widths.', status: 'TODO', priority: 'URGENT', tags: ['qa', 'mobile'], createdAt: daysAgo(0, 9), dueDate: daysAhead(1), completedAt: null, updatedAt: daysAgo(0, 9) },
    { id: 't-16', userId, projectId: projDash.id, title: 'Prototype legacy polling fallback', description: 'Cancelled in favor of TanStack Query invalidation.', status: 'CANCELLED', priority: 'LOW', tags: ['deprecated'], createdAt: daysAgo(12), dueDate: daysAgo(7), completedAt: null, updatedAt: daysAgo(7) },
  ];

  const workSessions = [
    { id: 'ws-1', userId, projectId: projDash.id, taskId: 't-10', title: 'Kanban drag-and-drop polish', category: 'Coding', notes: 'Completed column drop highlights.', startTime: daysAgo(0, 9), endTime: new Date(daysAgo(0, 9).getTime() + 5400000), durationSeconds: 5400, createdAt: daysAgo(0, 10) },
    { id: 'ws-2', userId, projectId: projApi.id, taskId: 't-9', title: 'Rate limiter & Helmet hardening', category: 'Security', notes: 'Added CORS dev support.', startTime: daysAgo(1, 10), endTime: new Date(daysAgo(1, 10).getTime() + 7200000), durationSeconds: 7200, createdAt: daysAgo(1, 12) },
    { id: 'ws-3', userId, projectId: projCli.id, taskId: 't-8', title: 'Elapsed time math & unit tests', category: 'Testing', notes: 'Zero drift verified.', startTime: daysAgo(2, 14), endTime: new Date(daysAgo(2, 14).getTime() + 4800000), durationSeconds: 4800, createdAt: daysAgo(2, 15) },
    { id: 'ws-4', userId, projectId: projDash.id, taskId: 't-7', title: 'Recharts trend visualizations', category: 'Coding', notes: 'All 6 charts responsive.', startTime: daysAgo(3, 11), endTime: new Date(daysAgo(3, 11).getTime() + 6300000), durationSeconds: 6300, createdAt: daysAgo(3, 13) },
    { id: 'ws-5', userId, projectId: projApi.id, taskId: 't-6', title: 'Analytics formula implementation', category: 'Backend', notes: 'Score breakdown verified.', startTime: daysAgo(5, 10), endTime: new Date(daysAgo(5, 10).getTime() + 5400000), durationSeconds: 5400, createdAt: daysAgo(5, 12) },
  ];

  const focusSessions = [
    { id: 'fs-1', userId, projectId: projDash.id, taskId: 't-11', sessionType: 'FOCUS', focusDurationSeconds: 1500, completed: true, createdAt: daysAgo(0, 10) },
    { id: 'fs-2', userId, projectId: projDash.id, taskId: 't-11', sessionType: 'SHORT_BREAK', focusDurationSeconds: 300, completed: true, createdAt: daysAgo(0, 11) },
    { id: 'fs-3', userId, projectId: projApi.id, taskId: 't-12', sessionType: 'FOCUS', focusDurationSeconds: 1500, completed: true, createdAt: daysAgo(1, 10) },
    { id: 'fs-4', userId, projectId: projCli.id, taskId: 't-8', sessionType: 'FOCUS', focusDurationSeconds: 1500, completed: true, createdAt: daysAgo(2, 14) },
    { id: 'fs-5', userId, projectId: projDash.id, taskId: 't-7', sessionType: 'FOCUS', focusDurationSeconds: 1500, completed: true, createdAt: daysAgo(3, 11) },
  ];

  const activities = [
    { id: 'act-1', userId, projectId: projApi.id, taskId: null, type: 'PROJECT_CREATED', description: 'Created project "Developer Productivity API"', createdAt: daysAgo(28, 10) },
    { id: 'act-2', userId, projectId: projDash.id, taskId: null, type: 'PROJECT_CREATED', description: 'Created project "Analytics Dashboard UI"', createdAt: daysAgo(22, 11) },
    { id: 'act-3', userId, projectId: projSchema.id, taskId: null, type: 'PROJECT_UPDATED', description: 'Updated project "Database Schema Migration" status to COMPLETED', createdAt: daysAgo(10, 16) },
    { id: 'act-4', userId, projectId: projDash.id, taskId: 't-7', type: 'TASK_COMPLETED', description: 'Completed task "Add Recharts productivity visualizations"', createdAt: daysAgo(3, 17) },
    { id: 'act-5', userId, projectId: projApi.id, taskId: 't-9', type: 'TASK_COMPLETED', description: 'Completed task "Ship API rate limiting & Helmet headers"', createdAt: daysAgo(1, 15) },
    { id: 'act-6', userId, projectId: projDash.id, taskId: 't-10', type: 'WORK_SESSION_COMPLETED', description: 'Logged 1h 30m work session — Kanban drag-and-drop polish', createdAt: daysAgo(0, 10) },
    { id: 'act-7', userId, projectId: projDash.id, taskId: 't-11', type: 'FOCUS_SESSION_COMPLETED', description: 'Completed 25m focus session on "Polish calendar month & week views"', createdAt: daysAgo(0, 11) },
    { id: 'act-8', userId, projectId: projDash.id, taskId: 't-10', type: 'TASK_COMPLETED', description: 'Completed task "Wire Kanban drag-and-drop status updates"', createdAt: daysAgo(0, 11) },
  ];

  return {
    users: [
      {
        id: userId,
        name: 'Harsh Raj',
        email: 'demo@devpulse.dev',
        passwordHash,
        createdAt: daysAgo(35),
        updatedAt: now,
      },
    ],
    settings: [
      {
        id: 'settings-demo-local',
        userId,
        theme: 'DARK',
        dailyProductivityGoal: 4,
        focusDurationMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        notificationsEnabled: true,
        updatedAt: now,
      },
    ],
    projects,
    tasks,
    workSessions,
    focusSessions,
    activities,
  };
}

function loadStore(): StoreData {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      return JSON.parse(raw, reviveDates) as StoreData;
    }
  } catch (err) {
    console.warn('Could not load local store, re-seeding:', err);
  }
  const seeded = buildDemoSeed();
  saveStore(seeded);
  return seeded;
}

function saveStore(data: StoreData): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

export function createLocalPrismaStore() {
  const store = loadStore();
  const persist = () => saveStore(store);

  const attachRelations = (table: string, row: AnyRecord, include?: AnyRecord) => {
    const out: AnyRecord = { ...row };
    if (!include) return out;
    if (table === 'user' && include.settings) {
      out.settings = store.settings.find((s) => s.userId === row.id) ?? null;
    }
    if (table === 'project') {
      if (include.tasks) {
        let list = store.tasks.filter((t) => t.projectId === row.id);
        list = sortRecords(list, include.tasks.orderBy);
        out.tasks = list.map((t) => (include.tasks.select ? projectSelect(t, include.tasks.select) : { ...t }));
      }
      if (include.workSessions) {
        let list = store.workSessions.filter((w) => w.projectId === row.id);
        list = sortRecords(list, include.workSessions.orderBy);
        if (include.workSessions.take) list = list.slice(0, include.workSessions.take);
        out.workSessions = list.map((w) =>
          include.workSessions.select ? projectSelect(w, include.workSessions.select) : { ...w }
        );
      }
      if (include.focusSessions) {
        const list = store.focusSessions.filter(
          (f) => f.projectId === row.id && matchesWhere(f, include.focusSessions.where)
        );
        out.focusSessions = list.map((f) =>
          include.focusSessions.select ? projectSelect(f, include.focusSessions.select) : { ...f }
        );
      }
    }
    if (table === 'task' || table === 'workSession' || table === 'focusSession' || table === 'activity') {
      if (include.project) {
        const p = store.projects.find((x) => x.id === row.projectId);
        out.project = p ? projectSelect(p, include.project.select) : null;
      }
      if (include.task) {
        const t = store.tasks.find((x) => x.id === row.taskId);
        out.task = t ? projectSelect(t, include.task.select) : null;
      }
      if (include.workSessions) {
        let list = store.workSessions.filter((w) => w.taskId === row.id);
        list = sortRecords(list, include.workSessions.orderBy);
        if (include.workSessions.take) list = list.slice(0, include.workSessions.take);
        out.workSessions = list;
      }
      if (include.focusSessions) {
        let list = store.focusSessions.filter((f) => f.taskId === row.id);
        list = sortRecords(list, include.focusSessions.orderBy);
        if (include.focusSessions.take) list = list.slice(0, include.focusSessions.take);
        out.focusSessions = list;
      }
    }
    return out;
  };

  return {
    $disconnect: async () => {},
    user: {
      findUnique: async ({ where, select, include }: AnyRecord) => {
        const found = store.users.find((u) => matchesWhere(u, where));
        if (!found) return null;
        if (select) {
          const out = projectSelect(found, select);
          if (select.settings) out.settings = store.settings.find((s) => s.userId === found.id) ?? null;
          return out;
        }
        return attachRelations('user', found, include);
      },
      findFirst: async ({ where, select }: AnyRecord) => {
        const found = store.users.find((u) => matchesWhere(u, where));
        return found ? projectSelect(found, select) : null;
      },
      create: async ({ data, select }: AnyRecord) => {
        const now = new Date();
        const id = crypto.randomUUID();
        const { settings: settingsNested, ...rest } = data;
        const user = { id, ...rest, createdAt: now, updatedAt: now };
        store.users.push(user);
        let userSetting: AnyRecord | null = null;
        if (settingsNested?.create) {
          const createdSetting: AnyRecord = {
            id: crypto.randomUUID(),
            userId: id,
            ...settingsNested.create,
            updatedAt: now,
          };
          userSetting = createdSetting;
          store.settings.push(createdSetting);
        }
        persist();
        if (select) {
          const out = projectSelect(user, select);
          if (select.settings) out.settings = userSetting;
          return out;
        }
        return user;
      },
      update: async ({ where, data, select }: AnyRecord) => {
        const found = store.users.find((u) => matchesWhere(u, where));
        if (!found) throw new Error('User not found');
        Object.assign(found, data, { updatedAt: new Date() });
        persist();
        if (select) {
          const out = projectSelect(found, select);
          if (select.settings) out.settings = store.settings.find((s) => s.userId === found.id) ?? null;
          return out;
        }
        return found;
      },
    },
    userSettings: {
      findUnique: async ({ where }: AnyRecord) => store.settings.find((s) => matchesWhere(s, where)) ?? null,
      upsert: async ({ where, create, update }: AnyRecord) => {
        const existing = store.settings.find((s) => matchesWhere(s, where));
        if (existing) {
          Object.assign(existing, update, { updatedAt: new Date() });
          persist();
          return { ...existing };
        }
        const row = { id: crypto.randomUUID(), ...create, updatedAt: new Date() };
        store.settings.push(row);
        persist();
        return { ...row };
      },
    },
    project: {
      create: async ({ data, include }: AnyRecord) => {
        const now = new Date();
        const row = {
          id: crypto.randomUUID(),
          description: null,
          startDate: null,
          deadline: null,
          ...data,
          createdAt: now,
          updatedAt: now,
        };
        store.projects.push(row);
        persist();
        return attachRelations('project', row, include);
      },
      findMany: async ({ where, include, select, orderBy }: AnyRecord) => {
        const list = sortRecords(
          store.projects.filter((p) => matchesWhere(p, where)),
          orderBy
        );
        if (select) return list.map((p) => projectSelect(p, select));
        return list.map((p) => attachRelations('project', p, include));
      },
      findFirst: async ({ where, include, select }: AnyRecord) => {
        const found = store.projects.find((p) => matchesWhere(p, where));
        if (!found) return null;
        if (select) return projectSelect(found, select);
        return attachRelations('project', found, include);
      },
      update: async ({ where, data, include }: AnyRecord) => {
        const found = store.projects.find((p) => matchesWhere(p, where));
        if (!found) throw new Error('Project not found');
        Object.assign(found, data, { updatedAt: new Date() });
        persist();
        return attachRelations('project', found, include);
      },
      delete: async ({ where }: AnyRecord) => {
        const idx = store.projects.findIndex((p) => matchesWhere(p, where));
        if (idx === -1) throw new Error('Project not found');
        const [removed] = store.projects.splice(idx, 1);
        store.tasks.forEach((t) => {
          if (t.projectId === removed.id) t.projectId = null;
        });
        persist();
        return removed;
      },
    },
    task: {
      create: async ({ data, include }: AnyRecord) => {
        const now = new Date();
        const row = {
          id: crypto.randomUUID(),
          description: null,
          dueDate: null,
          completedAt: null,
          projectId: null,
          tags: [],
          ...data,
          createdAt: now,
          updatedAt: now,
        };
        store.tasks.push(row);
        persist();
        return attachRelations('task', row, include);
      },
      findMany: async ({ where, include, select, orderBy, skip = 0, take }: AnyRecord) => {
        const sorted = sortRecords(
          store.tasks.filter((t) => matchesWhere(t, where)),
          orderBy
        );
        const sliced = take !== undefined ? sorted.slice(skip, skip + take) : sorted.slice(skip);
        if (select) return sliced.map((t) => projectSelect(t, select));
        return sliced.map((t) => attachRelations('task', t, include));
      },
      count: async ({ where }: AnyRecord) => store.tasks.filter((t) => matchesWhere(t, where)).length,
      findFirst: async ({ where, include, select }: AnyRecord) => {
        const found = store.tasks.find((t) => matchesWhere(t, where));
        if (!found) return null;
        if (select) return projectSelect(found, select);
        return attachRelations('task', found, include);
      },
      update: async ({ where, data, include }: AnyRecord) => {
        const found = store.tasks.find((t) => matchesWhere(t, where));
        if (!found) throw new Error('Task not found');
        Object.assign(found, data, { updatedAt: new Date() });
        persist();
        return attachRelations('task', found, include);
      },
      delete: async ({ where }: AnyRecord) => {
        const idx = store.tasks.findIndex((t) => matchesWhere(t, where));
        if (idx === -1) throw new Error('Task not found');
        const [removed] = store.tasks.splice(idx, 1);
        persist();
        return removed;
      },
    },
    workSession: {
      create: async ({ data, include }: AnyRecord) => {
        const row = { id: crypto.randomUUID(), ...data, createdAt: new Date() };
        store.workSessions.push(row);
        persist();
        return attachRelations('workSession', row, include);
      },
      findMany: async ({ where, include, select, orderBy, take }: AnyRecord) => {
        const sorted = sortRecords(
          store.workSessions.filter((w) => matchesWhere(w, where)),
          orderBy ?? { startTime: 'desc' }
        );
        const sliced = take !== undefined ? sorted.slice(0, take) : sorted;
        if (select) return sliced.map((w) => projectSelect(w, select));
        return sliced.map((w) => attachRelations('workSession', w, include));
      },
      findFirst: async ({ where }: AnyRecord) => store.workSessions.find((w) => matchesWhere(w, where)) ?? null,
      update: async ({ where, data, include }: AnyRecord) => {
        const found = store.workSessions.find((w) => matchesWhere(w, where));
        if (!found) throw new Error('WorkSession not found');
        Object.assign(found, data);
        persist();
        return attachRelations('workSession', found, include);
      },
      delete: async ({ where }: AnyRecord) => {
        const idx = store.workSessions.findIndex((w) => matchesWhere(w, where));
        if (idx === -1) throw new Error('WorkSession not found');
        const [removed] = store.workSessions.splice(idx, 1);
        persist();
        return removed;
      },
    },
    focusSession: {
      create: async ({ data, include }: AnyRecord) => {
        const row = { id: crypto.randomUUID(), ...data, createdAt: new Date() };
        store.focusSessions.push(row);
        persist();
        return attachRelations('focusSession', row, include);
      },
      findMany: async ({ where, include, select, orderBy, take }: AnyRecord) => {
        const sorted = sortRecords(
          store.focusSessions.filter((f) => matchesWhere(f, where)),
          orderBy ?? { createdAt: 'desc' }
        );
        const sliced = take !== undefined ? sorted.slice(0, take) : sorted;
        if (select) return sliced.map((f) => projectSelect(f, select));
        return sliced.map((f) => attachRelations('focusSession', f, include));
      },
    },
    activity: {
      create: async ({ data }: AnyRecord) => {
        const row = { id: crypto.randomUUID(), ...data, createdAt: new Date() };
        store.activities.push(row);
        persist();
        return row;
      },
      findMany: async ({ where, include, skip = 0, take }: AnyRecord) => {
        const list = store.activities
          .filter((a) => matchesWhere(a, where))
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
        return sliced.map((a) => attachRelations('activity', a, include));
      },
      count: async ({ where }: AnyRecord) => store.activities.filter((a) => matchesWhere(a, where)).length,
    },
  };
}
