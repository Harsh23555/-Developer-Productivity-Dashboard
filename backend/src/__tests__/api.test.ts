import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createInMemoryPrisma } from './mockPrisma.js';

const mockPrisma = createInMemoryPrisma();

vi.mock('../lib/prisma.js', () => ({
  prisma: mockPrisma,
}));

const { createApp } = await import('../app.js');
const app = createApp();

async function registerUser(name: string, email: string, password = 'Password123!') {
  const res = await request(app).post('/api/auth/register').send({ name, email, password });
  return { res, token: res.body.token as string, user: res.body.user };
}

describe('Developer Productivity Dashboard REST API', () => {
  beforeEach(() => {
    mockPrisma.__reset();
  });

  it('responds ok on /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  describe('Authentication & User Profile', () => {
    it('registers, prevents duplicate email, logs in, rejects bad password, and returns /me', async () => {
      const reg = await registerUser('Alice Dev', 'alice@example.com');
      expect(reg.res.status).toBe(201);
      expect(reg.token).toBeTruthy();
      expect(reg.user.passwordHash).toBeUndefined();

      const dup = await registerUser('Alice Two', 'alice@example.com');
      expect(dup.res.status).toBe(409);

      const badLogin = await request(app)
        .post('/api/auth/login')
        .send({ email: 'alice@example.com', password: 'wrong-password' });
      expect(badLogin.status).toBe(401);

      const login = await request(app)
        .post('/api/auth/login')
        .send({ email: 'alice@example.com', password: 'Password123!' });
      expect(login.status).toBe(200);
      expect(login.body.user.email).toBe('alice@example.com');

      const unauth = await request(app).get('/api/auth/me');
      expect(unauth.status).toBe(401);

      const me = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${login.body.token}`);
      expect(me.status).toBe(200);
      expect(me.body.user.name).toBe('Alice Dev');

      const updatedProfile = await request(app)
        .put('/api/users/me')
        .set('Authorization', `Bearer ${login.body.token}`)
        .send({ name: 'Alice Senior Dev' });
      expect(updatedProfile.status).toBe(200);
      expect(updatedProfile.body.user.name).toBe('Alice Senior Dev');

      const logout = await request(app).post('/api/auth/logout');
      expect(logout.status).toBe(200);
    });
  });

  describe('Projects, Tasks & Authorization Isolation', () => {
    it('handles full project and task CRUD, filters, completion timestamps, and prevents cross-user access', async () => {
      const alice = await registerUser('Alice', 'alice@example.com');
      const bob = await registerUser('Bob', 'bob@example.com');

      // Create project for Alice
      const projRes = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({
          name: 'API Refactor',
          description: 'Clean Express modules',
          status: 'ACTIVE',
          deadline: '2026-12-31',
        });
      expect(projRes.status).toBe(201);
      const projectId = projRes.body.project.id;

      // Bob cannot read, update, or delete Alice's project
      const bobRead = await request(app)
        .get(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${bob.token}`);
      expect(bobRead.status).toBe(404);

      const bobDel = await request(app)
        .delete(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${bob.token}`);
      expect(bobDel.status).toBe(404);

      // Validation error on too-short task title
      const invalidTask = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ title: 'x' });
      expect(invalidTask.status).toBe(400);
      expect(invalidTask.body.code).toBe('VALIDATION_ERROR');

      // Create two tasks
      const task1 = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({
          title: 'Write Zod validators',
          priority: 'HIGH',
          projectId,
          tags: ['backend', 'validation'],
          dueDate: '2026-12-29',
        });
      expect(task1.status).toBe(201);
      expect(task1.body.task.tags).toEqual(['backend', 'validation']);
      const task1Id = task1.body.task.id;

      const task2 = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({
          title: 'Add rate limiter',
          priority: 'URGENT',
          projectId,
          tags: ['security'],
        });
      expect(task2.status).toBe(201);

      // Bob cannot access Alice's task
      const bobTask = await request(app)
        .get(`/api/tasks/${task1Id}`)
        .set('Authorization', `Bearer ${bob.token}`);
      expect(bobTask.status).toBe(404);

      // Filter by priority & search
      const filtered = await request(app)
        .get('/api/tasks?priority=URGENT&search=limiter')
        .set('Authorization', `Bearer ${alice.token}`);
      expect(filtered.status).toBe(200);
      expect(filtered.body.tasks).toHaveLength(1);
      expect(filtered.body.tasks[0].title).toBe('Add rate limiter');

      // Mark task1 COMPLETED -> sets completedAt
      const completed = await request(app)
        .patch(`/api/tasks/${task1Id}/status`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ status: 'COMPLETED' });
      expect(completed.status).toBe(200);
      expect(completed.body.task.completedAt).toBeTruthy();

      // Check project progress updates to 50% (1 of 2 tasks completed)
      const projList = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${alice.token}`);
      expect(projList.body.projects[0].progress).toBe(50);
      expect(projList.body.projects[0].completedTasks).toBe(1);
      expect(projList.body.projects[0].pendingTasks).toBe(1);

      // Reopen task1 -> clears completedAt
      const reopened = await request(app)
        .patch(`/api/tasks/${task1Id}/status`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ status: 'TODO' });
      expect(reopened.status).toBe(200);
      expect(reopened.body.task.completedAt).toBeNull();

      // Delete task1
      const delTask = await request(app)
        .delete(`/api/tasks/${task1Id}`)
        .set('Authorization', `Bearer ${alice.token}`);
      expect(delTask.status).toBe(200);

      // Delete project (task2 stays unassigned)
      const delProj = await request(app)
        .delete(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${alice.token}`);
      expect(delProj.status).toBe(200);

      const remaining = await request(app)
        .get('/api/tasks')
        .set('Authorization', `Bearer ${alice.token}`);
      expect(remaining.body.tasks).toHaveLength(1);
      expect(remaining.body.tasks[0].projectId).toBeNull();
    });
  });

  describe('Analytics, Work Sessions, Focus Sessions, Activity & Settings', () => {
    it('tracks work & focus sessions, computes analytics, records activity, and persists settings', async () => {
      const user = await registerUser('Dev User', 'dev@example.com');

      const proj = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${user.token}`)
        .send({ name: 'Dashboard UI', status: 'ACTIVE' });
      const projectId = proj.body.project.id;

      const task = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${user.token}`)
        .send({ title: 'Build charts', status: 'COMPLETED', projectId, tags: ['recharts'] });
      const taskId = task.body.task.id;

      // Reject endTime before startTime
      const badWs = await request(app)
        .post('/api/work-sessions')
        .set('Authorization', `Bearer ${user.token}`)
        .send({
          startTime: '2026-12-28T12:00:00.000Z',
          endTime: '2026-12-28T10:00:00.000Z',
        });
      expect(badWs.status).toBe(400);

      // Valid work session (2 hours)
      const now = new Date();
      const twoHoursAgo = new Date(now.getTime() - 7200 * 1000);
      const ws = await request(app)
        .post('/api/work-sessions')
        .set('Authorization', `Bearer ${user.token}`)
        .send({
          title: 'Recharts integration',
          category: 'Coding',
          projectId,
          taskId,
          startTime: twoHoursAgo.toISOString(),
          endTime: now.toISOString(),
        });
      expect(ws.status).toBe(201);
      expect(ws.body.session.durationSeconds).toBe(7200);

      // Focus session (25 minutes)
      const fs = await request(app)
        .post('/api/focus-sessions')
        .set('Authorization', `Bearer ${user.token}`)
        .send({
          projectId,
          taskId,
          sessionType: 'FOCUS',
          focusDurationSeconds: 1500,
          completed: true,
        });
      expect(fs.status).toBe(201);

      const fsList = await request(app)
        .get('/api/focus-sessions')
        .set('Authorization', `Bearer ${user.token}`);
      expect(fsList.body.summary.completedFocusCount).toBe(1);
      expect(fsList.body.summary.totalFocusSeconds).toBe(1500);

      // Analytics overview
      const overview = await request(app)
        .get('/api/analytics/overview')
        .set('Authorization', `Bearer ${user.token}`);
      expect(overview.status).toBe(200);
      expect(overview.body.overview.totalProjects).toBe(1);
      expect(overview.body.overview.completedTasks).toBe(1);
      expect(overview.body.overview.productivityScore).toBeGreaterThan(0);

      // Productivity series
      const prod = await request(app)
        .get('/api/analytics/productivity?range=7d')
        .set('Authorization', `Bearer ${user.token}`);
      expect(prod.status).toBe(200);
      expect(prod.body.daily).toHaveLength(7);
      expect(prod.body.weekly).toHaveLength(4);
      expect(prod.body.monthly).toHaveLength(6);

      // Activity log contains created project, task, work session, focus session
      const act = await request(app)
        .get('/api/activity')
        .set('Authorization', `Bearer ${user.token}`);
      expect(act.status).toBe(200);
      expect(act.body.activities.length).toBeGreaterThanOrEqual(4);

      // Settings update
      const settingsPut = await request(app)
        .put('/api/settings')
        .set('Authorization', `Bearer ${user.token}`)
        .send({
          theme: 'LIGHT',
          dailyProductivityGoal: 6,
          focusDurationMinutes: 30,
          shortBreakMinutes: 7,
          longBreakMinutes: 20,
          notificationsEnabled: false,
        });
      expect(settingsPut.status).toBe(200);
      expect(settingsPut.body.settings.dailyProductivityGoal).toBe(6);
      expect(settingsPut.body.settings.theme).toBe('LIGHT');

      // Integrations status reports external telemetry as inactive/not configured
      const integrations = await request(app)
        .get('/api/integrations/status')
        .set('Authorization', `Bearer ${user.token}`);
      expect(integrations.status).toBe(200);
      const github = integrations.body.integrations.find((i: any) => i.id === 'github');
      expect(github.active).toBe(false);
    });
  });
});
