import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@/context/ThemeContext';
import { ProjectFormModal } from '@/components/projects/ProjectFormModal';
import { TaskFormModal } from '@/components/tasks/TaskFormModal';
import { FocusModePage } from '@/pages/FocusModePage';
import { DashboardPage } from '@/pages/DashboardPage';
import { formatClock, formatDuration } from '@/lib/utils';

// Mock AuthContext for isolated component tests
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 'user-1',
      name: 'Harsh Raj',
      email: 'harsh@example.com',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      settings: {
        id: 'set-1',
        userId: 'user-1',
        theme: 'DARK',
        dailyProductivityGoal: 4,
        focusDurationMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        notificationsEnabled: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    },
    isLoading: false,
    isAuthenticated: true,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    setUser: vi.fn(),
  }),
}));

vi.mock('@/lib/api', () => ({
  ApiError: class ApiError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  },
  api: {
    get: vi.fn(async (path: string) => {
      if (path === '/analytics/overview') {
        return {
          overview: {
            totalProjects: 3,
            activeProjects: 2,
            totalTasks: 12,
            completedTasks: 8,
            pendingTasks: 4,
            cancelledTasks: 0,
            overdueTasks: 1,
            productivityScore: 84,
            productivityScoreDelta: 12,
            tasksCompletedToday: 2,
            tasksCompletedTodayDelta: 1,
            weeklyCompletionRate: 75,
            weeklyCompletionRateDelta: 5,
            avgCompletionTimeHours: 6.4,
            totalWorkHoursThisWeek: 14.5,
            totalFocusMinutesThisWeek: 150,
            completedThisWeek: 6,
            completedPrevWeek: 5,
            dailyProductivityGoal: 4,
          },
          formula: {
            description: 'Score = Completion Rate (40 pts) + Goal Attainment (30 pts) + Focus (30 pts).',
            components: { completionRateWeight: 40, dailyGoalWeight: 30, focusTimeWeight: 30 },
          },
        };
      }
      if (path === '/analytics/productivity') {
        return {
          range: { key: '7d', start: '', end: '', days: 7 },
          summary: { productivityScore: 84, completedTasks: 6, createdTasks: 8, completionRate: 75, workHours: 14.5, focusMinutes: 150, dailyProductivityGoal: 4 },
          daily: [{ date: '2026-12-28', label: 'Dec 28', completed: 2, created: 2, workMinutes: 90, focusMinutes: 50, score: 85 }],
          weekly: [{ week: 'This week', rangeLabel: 'Dec 22 - Dec 28', completed: 6, created: 8, workHours: 14.5, focusHours: 2.5 }],
          monthly: [{ month: 'Dec', completed: 8, created: 12, completionRate: 67 }],
          formula: 'Test formula',
        };
      }
      if (path === '/analytics/tasks') {
        return {
          total: 12,
          byStatus: [
            { status: 'TODO', label: 'To Do', count: 2, color: '#64748b' },
            { status: 'IN_PROGRESS', label: 'In Progress', count: 2, color: '#3b82f6' },
            { status: 'COMPLETED', label: 'Completed', count: 8, color: '#10b981' },
            { status: 'CANCELLED', label: 'Cancelled', count: 0, color: '#ef4444' },
          ],
          byPriority: [
            { priority: 'LOW', label: 'Low', count: 2, color: '#64748b' },
            { priority: 'MEDIUM', label: 'Medium', count: 4, color: '#6366f1' },
            { priority: 'HIGH', label: 'High', count: 4, color: '#f59e0b' },
            { priority: 'URGENT', label: 'Urgent', count: 2, color: '#ef4444' },
          ],
          topTags: [{ tag: 'backend', count: 5 }],
        };
      }
      if (path === '/analytics/projects') {
        return {
          projects: [
            { id: 'p1', name: 'API Service', status: 'ACTIVE', deadline: null, totalTasks: 6, completedTasks: 4, pendingTasks: 2, progress: 67, workHours: 8, focusMinutes: 75 },
          ],
        };
      }
      if (path === '/activity') return { activities: [] };
      if (path === '/projects') return { projects: [{ id: 'p1', name: 'API Service', status: 'ACTIVE' }] };
      if (path === '/tasks') return { tasks: [] };
      if (path === '/focus-sessions') return { sessions: [], summary: { totalSessions: 0, completedFocusCount: 0, totalFocusSeconds: 0 } };
      return {};
    }),
    post: vi.fn(async () => ({})),
    put: vi.fn(async () => ({})),
    patch: vi.fn(async () => ({})),
    delete: vi.fn(async () => ({})),
  },
}));

function renderWithProviders(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ThemeProvider>
        <MemoryRouter>{ui}</MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('Utility formatters', () => {
  it('formats durations and clocks accurately', () => {
    expect(formatDuration(3660)).toBe('1h 1m');
    expect(formatDuration(125)).toBe('2m 5s');
    expect(formatClock(1500)).toBe('25:00');
    expect(formatClock(3665)).toBe('01:01:05');
  });
});

describe('Form Validation Modals', () => {
  it('validates and submits ProjectFormModal', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(
      <ProjectFormModal open onOpenChange={vi.fn()} onSubmit={onSubmit} />
    );

    await user.click(screen.getByRole('button', { name: /create project/i }));
    expect(await screen.findByText(/at least 2 characters/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/project name/i), 'DevPulse v2');
    await user.click(screen.getByRole('button', { name: /create project/i }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].name).toBe('DevPulse v2');
  });

  it('validates and parses comma-separated tags in TaskFormModal', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(
      <TaskFormModal
        open
        onOpenChange={vi.fn()}
        projects={[{ id: 'p1', name: 'API Service', description: null, status: 'ACTIVE', startDate: null, deadline: null, userId: 'u1', createdAt: '', updatedAt: '', totalTasks: 0, completedTasks: 0, pendingTasks: 0, progress: 0 }]}
        onSubmit={onSubmit}
      />
    );

    await user.click(screen.getByRole('button', { name: /create task/i }));
    expect(await screen.findByText(/at least 2 characters/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/title/i), 'Write unit tests');
    await user.type(screen.getByLabelText(/tags/i), 'Testing, Vitest, testing');
    await user.click(screen.getByRole('button', { name: /create task/i }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].tags).toEqual(['testing', 'vitest']);
  });
});

describe('DashboardPage', () => {
  it('renders live KPI overview cards and productivity formula', async () => {
    renderWithProviders(<DashboardPage />);
    expect(await screen.findByText('84/100')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(screen.getByText('6.4h')).toBeInTheDocument();
    expect(screen.getByText(/Productivity Score Formula:/i)).toBeInTheDocument();
    expect(screen.getByText('Daily Productivity Score')).toBeInTheDocument();
    expect(screen.getByText('Task Status Distribution')).toBeInTheDocument();
  });
});

describe('FocusModePage timer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('starts, ticks down, pauses, and resets accurately', () => {
    renderWithProviders(<FocusModePage />);
    expect(screen.getByTestId('focus-clock')).toHaveTextContent('25:00');

    fireEvent.click(screen.getByRole('button', { name: /start focus/i }));
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByTestId('focus-clock')).toHaveTextContent('24:57');

    fireEvent.click(screen.getByRole('button', { name: /pause/i }));
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByTestId('focus-clock')).toHaveTextContent('24:57');

    fireEvent.click(screen.getByRole('button', { name: /reset timer/i }));
    expect(screen.getByTestId('focus-clock')).toHaveTextContent('25:00');
    vi.useRealTimers();
  });
});
