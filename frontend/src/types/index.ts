export type ProjectStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type FocusSessionType = 'FOCUS' | 'SHORT_BREAK' | 'LONG_BREAK';
export type ThemeMode = 'DARK' | 'LIGHT';

export type ActivityType =
  | 'TASK_CREATED'
  | 'TASK_UPDATED'
  | 'TASK_COMPLETED'
  | 'TASK_REOPENED'
  | 'TASK_DELETED'
  | 'PROJECT_CREATED'
  | 'PROJECT_UPDATED'
  | 'PROJECT_DELETED'
  | 'FOCUS_SESSION_COMPLETED'
  | 'WORK_SESSION_COMPLETED'
  | 'SETTINGS_UPDATED';

export interface UserSettings {
  id: string;
  userId: string;
  theme: ThemeMode;
  dailyProductivityGoal: number;
  focusDurationMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  notificationsEnabled: boolean;
  updatedAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  updatedAt: string;
  settings?: UserSettings | null;
}

export interface Project {
  id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  startDate: string | null;
  deadline: string | null;
  userId: string;
  createdAt: string;
  updatedAt: string;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  progress: number;
  totalWorkSeconds?: number;
  tasks?: Task[];
  workSessions?: WorkSession[];
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  tags: string[];
  dueDate: string | null;
  completedAt: string | null;
  projectId: string | null;
  userId: string;
  createdAt: string;
  updatedAt: string;
  project?: { id: string; name: string; status: ProjectStatus } | null;
  workSessions?: WorkSession[];
  focusSessions?: FocusSession[];
}

export interface WorkSession {
  id: string;
  userId: string;
  projectId: string | null;
  taskId: string | null;
  title: string | null;
  category: string;
  notes: string | null;
  startTime: string;
  endTime: string | null;
  durationSeconds: number;
  createdAt: string;
  project?: { id: string; name: string } | null;
  task?: { id: string; title: string } | null;
}

export interface FocusSession {
  id: string;
  userId: string;
  projectId: string | null;
  taskId: string | null;
  sessionType: FocusSessionType;
  focusDurationSeconds: number;
  completed: boolean;
  createdAt: string;
  project?: { id: string; name: string } | null;
  task?: { id: string; title: string } | null;
}

export interface Activity {
  id: string;
  userId: string;
  projectId: string | null;
  taskId: string | null;
  type: ActivityType;
  description: string;
  createdAt: string;
  project?: { id: string; name: string } | null;
  task?: { id: string; title: string } | null;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AnalyticsOverview {
  overview: {
    totalProjects: number;
    activeProjects: number;
    totalTasks: number;
    completedTasks: number;
    pendingTasks: number;
    cancelledTasks: number;
    overdueTasks: number;
    productivityScore: number;
    productivityScoreDelta: number | null;
    tasksCompletedToday: number;
    tasksCompletedTodayDelta: number | null;
    weeklyCompletionRate: number;
    weeklyCompletionRateDelta: number | null;
    avgCompletionTimeHours: number;
    totalWorkHoursThisWeek: number;
    totalFocusMinutesThisWeek: number;
    completedThisWeek: number;
    completedPrevWeek: number;
    dailyProductivityGoal: number;
  };
  formula: {
    description: string;
    components: {
      completionRateWeight: number;
      dailyGoalWeight: number;
      focusTimeWeight: number;
    };
  };
}

export interface ProductivityAnalytics {
  range: { key: string; start: string; end: string; days: number };
  summary: {
    productivityScore: number;
    completedTasks: number;
    createdTasks: number;
    completionRate: number;
    workHours: number;
    focusMinutes: number;
    dailyProductivityGoal: number;
  };
  daily: Array<{
    date: string;
    label: string;
    completed: number;
    created: number;
    workMinutes: number;
    focusMinutes: number;
    score: number;
  }>;
  weekly: Array<{
    week: string;
    rangeLabel: string;
    completed: number;
    created: number;
    workHours: number;
    focusHours: number;
  }>;
  monthly: Array<{
    month: string;
    completed: number;
    created: number;
    completionRate: number;
  }>;
  formula: string;
}

export interface TaskAnalytics {
  total: number;
  byStatus: Array<{ status: TaskStatus; label: string; count: number; color: string }>;
  byPriority: Array<{ priority: TaskPriority; label: string; count: number; color: string }>;
  topTags: Array<{ tag: string; count: number }>;
}

export interface ProjectAnalytics {
  projects: Array<{
    id: string;
    name: string;
    status: ProjectStatus;
    deadline: string | null;
    totalTasks: number;
    completedTasks: number;
    pendingTasks: number;
    progress: number;
    workHours: number;
    focusMinutes: number;
  }>;
}

export interface IntegrationStatus {
  id: string;
  name: string;
  description: string;
  status: 'AVAILABLE' | 'NOT_CONFIGURED' | 'CLIENT_MANAGED' | 'CONNECTED';
  active: boolean;
}
