import crypto from 'crypto';

type AnyRecord = Record<string, any>;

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

export function createInMemoryPrisma() {
  const users: AnyRecord[] = [];
  const settings: AnyRecord[] = [];
  const projects: AnyRecord[] = [];
  const tasks: AnyRecord[] = [];
  const workSessions: AnyRecord[] = [];
  const focusSessions: AnyRecord[] = [];
  const activities: AnyRecord[] = [];

  const reset = () => {
    users.length = 0;
    settings.length = 0;
    projects.length = 0;
    tasks.length = 0;
    workSessions.length = 0;
    focusSessions.length = 0;
    activities.length = 0;
  };

  const attachRelations = (table: string, row: AnyRecord, include?: AnyRecord) => {
    const out: AnyRecord = { ...row };
    if (!include) return out;
    if (table === 'user' && include.settings) {
      out.settings = settings.find((s) => s.userId === row.id) ?? null;
    }
    if (table === 'project') {
      if (include.tasks) {
        out.tasks = tasks
          .filter((t) => t.projectId === row.id)
          .map((t) => (include.tasks.select ? projectSelect(t, include.tasks.select) : { ...t }));
      }
      if (include.workSessions) {
        out.workSessions = workSessions
          .filter((w) => w.projectId === row.id)
          .map((w) => (include.workSessions.select ? projectSelect(w, include.workSessions.select) : { ...w }));
      }
      if (include.focusSessions) {
        out.focusSessions = focusSessions
          .filter((f) => f.projectId === row.id && matchesWhere(f, include.focusSessions.where))
          .map((f) => (include.focusSessions.select ? projectSelect(f, include.focusSessions.select) : { ...f }));
      }
    }
    if (table === 'task' || table === 'workSession' || table === 'focusSession' || table === 'activity') {
      if (include.project) {
        const p = projects.find((x) => x.id === row.projectId);
        out.project = p ? projectSelect(p, include.project.select) : null;
      }
      if (include.task) {
        const t = tasks.find((x) => x.id === row.taskId);
        out.task = t ? projectSelect(t, include.task.select) : null;
      }
      if (include.workSessions) {
        out.workSessions = workSessions.filter((w) => w.taskId === row.id);
      }
      if (include.focusSessions) {
        out.focusSessions = focusSessions.filter((f) => f.taskId === row.id);
      }
    }
    return out;
  };

  return {
    __reset: reset,
    $disconnect: async () => {},
    user: {
      findUnique: async ({ where, select, include }: AnyRecord) => {
        const found = users.find((u) => matchesWhere(u, where));
        if (!found) return null;
        if (select) {
          const out = projectSelect(found, select);
          if (select.settings) out.settings = settings.find((s) => s.userId === found.id) ?? null;
          return out;
        }
        return attachRelations('user', found, include);
      },
      findFirst: async ({ where, select }: AnyRecord) => {
        const found = users.find((u) => matchesWhere(u, where));
        return found ? projectSelect(found, select) : null;
      },
      create: async ({ data, select }: AnyRecord) => {
        const now = new Date();
        const id = crypto.randomUUID();
        const { settings: settingsNested, ...rest } = data;
        const user = { id, ...rest, createdAt: now, updatedAt: now };
        users.push(user);
        let userSetting: AnyRecord | null = null;
        if (settingsNested?.create) {
          userSetting = {
            id: crypto.randomUUID(),
            userId: id,
            ...settingsNested.create,
            updatedAt: now,
          };
          settings.push(userSetting);
        }
        if (select) {
          const out = projectSelect(user, select);
          if (select.settings) out.settings = userSetting;
          return out;
        }
        return user;
      },
      update: async ({ where, data, select }: AnyRecord) => {
        const found = users.find((u) => matchesWhere(u, where));
        if (!found) throw new Error('User not found');
        Object.assign(found, data, { updatedAt: new Date() });
        if (select) {
          const out = projectSelect(found, select);
          if (select.settings) out.settings = settings.find((s) => s.userId === found.id) ?? null;
          return out;
        }
        return found;
      },
    },
    userSettings: {
      findUnique: async ({ where }: AnyRecord) => settings.find((s) => matchesWhere(s, where)) ?? null,
      upsert: async ({ where, create, update }: AnyRecord) => {
        const existing = settings.find((s) => matchesWhere(s, where));
        if (existing) {
          Object.assign(existing, update, { updatedAt: new Date() });
          return { ...existing };
        }
        const row = { id: crypto.randomUUID(), ...create, updatedAt: new Date() };
        settings.push(row);
        return { ...row };
      },
    },
    project: {
      create: async ({ data, include }: AnyRecord) => {
        const now = new Date();
        const row = { id: crypto.randomUUID(), description: null, startDate: null, deadline: null, ...data, createdAt: now, updatedAt: now };
        projects.push(row);
        return attachRelations('project', row, include);
      },
      findMany: async ({ where, include, select }: AnyRecord) => {
        const list = projects.filter((p) => matchesWhere(p, where));
        if (select) return list.map((p) => projectSelect(p, select));
        return list.map((p) => attachRelations('project', p, include));
      },
      findFirst: async ({ where, include, select }: AnyRecord) => {
        const found = projects.find((p) => matchesWhere(p, where));
        if (!found) return null;
        if (select) return projectSelect(found, select);
        return attachRelations('project', found, include);
      },
      update: async ({ where, data, include }: AnyRecord) => {
        const found = projects.find((p) => matchesWhere(p, where));
        if (!found) throw new Error('Project not found');
        Object.assign(found, data, { updatedAt: new Date() });
        return attachRelations('project', found, include);
      },
      delete: async ({ where }: AnyRecord) => {
        const idx = projects.findIndex((p) => matchesWhere(p, where));
        if (idx === -1) throw new Error('Project not found');
        const [removed] = projects.splice(idx, 1);
        tasks.forEach((t) => {
          if (t.projectId === removed.id) t.projectId = null;
        });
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
        tasks.push(row);
        return attachRelations('task', row, include);
      },
      findMany: async ({ where, include, select, orderBy, skip = 0, take }: AnyRecord) => {
        let list = tasks.filter((t) => matchesWhere(t, where));
        if (orderBy) {
          const [field, dir] = Object.entries(orderBy)[0] as [string, string];
          list = [...list].sort((a, b) => {
            const av = a[field] instanceof Date ? a[field].getTime() : String(a[field] ?? '');
            const bv = b[field] instanceof Date ? b[field].getTime() : String(b[field] ?? '');
            if (av < bv) return dir === 'asc' ? -1 : 1;
            if (av > bv) return dir === 'asc' ? 1 : -1;
            return 0;
          });
        }
        const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
        if (select) return sliced.map((t) => projectSelect(t, select));
        return sliced.map((t) => attachRelations('task', t, include));
      },
      count: async ({ where }: AnyRecord) => tasks.filter((t) => matchesWhere(t, where)).length,
      findFirst: async ({ where, include, select }: AnyRecord) => {
        const found = tasks.find((t) => matchesWhere(t, where));
        if (!found) return null;
        if (select) return projectSelect(found, select);
        return attachRelations('task', found, include);
      },
      update: async ({ where, data, include }: AnyRecord) => {
        const found = tasks.find((t) => matchesWhere(t, where));
        if (!found) throw new Error('Task not found');
        Object.assign(found, data, { updatedAt: new Date() });
        return attachRelations('task', found, include);
      },
      delete: async ({ where }: AnyRecord) => {
        const idx = tasks.findIndex((t) => matchesWhere(t, where));
        if (idx === -1) throw new Error('Task not found');
        const [removed] = tasks.splice(idx, 1);
        return removed;
      },
    },
    workSession: {
      create: async ({ data, include }: AnyRecord) => {
        const row = { id: crypto.randomUUID(), ...data, createdAt: new Date() };
        workSessions.push(row);
        return attachRelations('workSession', row, include);
      },
      findMany: async ({ where, include, select, take }: AnyRecord) => {
        const list = workSessions
          .filter((w) => matchesWhere(w, where))
          .sort((a, b) => b.startTime.getTime() - a.startTime.getTime());
        const sliced = take !== undefined ? list.slice(0, take) : list;
        if (select) return sliced.map((w) => projectSelect(w, select));
        return sliced.map((w) => attachRelations('workSession', w, include));
      },
      findFirst: async ({ where }: AnyRecord) => workSessions.find((w) => matchesWhere(w, where)) ?? null,
      update: async ({ where, data, include }: AnyRecord) => {
        const found = workSessions.find((w) => matchesWhere(w, where));
        if (!found) throw new Error('WorkSession not found');
        Object.assign(found, data);
        return attachRelations('workSession', found, include);
      },
      delete: async ({ where }: AnyRecord) => {
        const idx = workSessions.findIndex((w) => matchesWhere(w, where));
        if (idx === -1) throw new Error('WorkSession not found');
        return workSessions.splice(idx, 1)[0];
      },
    },
    focusSession: {
      create: async ({ data, include }: AnyRecord) => {
        const row = { id: crypto.randomUUID(), ...data, createdAt: new Date() };
        focusSessions.push(row);
        return attachRelations('focusSession', row, include);
      },
      findMany: async ({ where, include, select, take }: AnyRecord) => {
        const list = focusSessions
          .filter((f) => matchesWhere(f, where))
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        const sliced = take !== undefined ? list.slice(0, take) : list;
        if (select) return sliced.map((f) => projectSelect(f, select));
        return sliced.map((f) => attachRelations('focusSession', f, include));
      },
    },
    activity: {
      create: async ({ data }: AnyRecord) => {
        const row = { id: crypto.randomUUID(), ...data, createdAt: new Date() };
        activities.push(row);
        return row;
      },
      findMany: async ({ where, include, skip = 0, take }: AnyRecord) => {
        const list = activities
          .filter((a) => matchesWhere(a, where))
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
        return sliced.map((a) => attachRelations('activity', a, include));
      },
      count: async ({ where }: AnyRecord) => activities.filter((a) => matchesWhere(a, where)).length,
    },
  };
}
