import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity as ActivityIcon,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  CheckSquare,
  Clock,
  FolderKanban,
  Gauge,
  Hourglass,
  ListTodo,
  Plus,
  Target,
  Timer,
  TrendingUp,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DashboardSkeleton } from '@/components/shared/LoadingSkeleton';
import {
  DailyProductivityChart,
  MonthlyProductivityTrendChart,
  ProjectProgressChart,
  TaskStatusDistributionChart,
  WeeklyTaskCompletionChart,
  WorkloadDistributionChart,
} from '@/components/charts/ProductivityCharts';
import { cn, formatRelativeTime } from '@/lib/utils';
import type {
  Activity,
  AnalyticsOverview,
  ProductivityAnalytics,
  ProjectAnalytics,
  TaskAnalytics,
} from '@/types';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ElementType;
  iconBg: string;
  iconColor: string;
  delta?: number | null;
  deltaSuffix?: string;
  subtitle?: string;
  to?: string;
}

function StatCard({
  title,
  value,
  icon: Icon,
  iconBg,
  iconColor,
  delta,
  deltaSuffix = '',
  subtitle,
  to,
}: StatCardProps) {
  const inner = (
    <Card className={cn('h-full transition-all', to && 'hover:border-primary/40 hover:shadow-md hover:shadow-primary/5 cursor-pointer')}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-medium text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold font-mono tracking-tight">{value}</p>
          </div>
          <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', iconBg)}>
            <Icon className={cn('h-5 w-5', iconColor)} />
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2 text-[11px] min-h-[16px]">
          {delta !== undefined && delta !== null ? (
            <span
              className={cn(
                'inline-flex items-center font-medium',
                delta >= 0 ? 'text-emerald-400' : 'text-rose-400'
              )}
            >
              {delta >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
              {delta >= 0 ? `+${delta}` : delta}
              {deltaSuffix}
            </span>
          ) : null}
          {subtitle && <span className="text-muted-foreground truncate">{subtitle}</span>}
        </div>
      </CardContent>
    </Card>
  );

  return to ? <Link to={to}>{inner}</Link> : inner;
}

export function DashboardPage() {
  const { user } = useAuth();

  const overviewQ = useQuery({
    queryKey: ['analytics', 'overview'],
    queryFn: () => api.get<AnalyticsOverview>('/analytics/overview'),
  });
  const productivityQ = useQuery({
    queryKey: ['analytics', 'productivity', '7d'],
    queryFn: () => api.get<ProductivityAnalytics>('/analytics/productivity', { range: '7d' }),
  });
  const tasksQ = useQuery({
    queryKey: ['analytics', 'tasks'],
    queryFn: () => api.get<TaskAnalytics>('/analytics/tasks'),
  });
  const projectsQ = useQuery({
    queryKey: ['analytics', 'projects'],
    queryFn: () => api.get<ProjectAnalytics>('/analytics/projects'),
  });
  const activityQ = useQuery({
    queryKey: ['activity', 'recent'],
    queryFn: () => api.get<{ activities: Activity[] }>('/activity', { limit: 6 }),
  });

  const isLoading =
    overviewQ.isLoading || productivityQ.isLoading || tasksQ.isLoading || projectsQ.isLoading;

  if (isLoading) return <DashboardSkeleton />;

  const overview = overviewQ.data?.overview;
  const formulaDesc = overviewQ.data?.formula?.description;
  const productivity = productivityQ.data;
  const taskStats = tasksQ.data;
  const projectStats = projectsQ.data?.projects ?? [];
  const activities = activityQ.data?.activities ?? [];

  if (!overview || !productivity || !taskStats) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-muted-foreground">
          Unable to load dashboard analytics. Please verify the API server and database connection.
        </p>
        <Button className="mt-4" size="sm" onClick={() => overviewQ.refetch()}>
          Retry
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Greeting & Quick actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
            Welcome back, {user?.name?.split(' ')[0] || 'Developer'}
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            {overview.tasksCompletedToday} / {overview.dailyProductivityGoal} daily goal tasks completed ·{' '}
            {overview.totalWorkHoursThisWeek}h work logged &amp; {overview.totalFocusMinutesThisWeek}m focused this week
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to="/focus">
              <Timer className="h-4 w-4 text-primary" />
              Start Focus
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to="/projects">
              <FolderKanban className="h-4 w-4" />
              Projects
            </Link>
          </Button>
          <Button size="sm" asChild>
            <Link to="/tasks">
              <Plus className="h-4 w-4" />
              Manage Tasks
            </Link>
          </Button>
        </div>
      </div>

      {/* 8 Overview KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Projects"
          value={overview.totalProjects}
          icon={FolderKanban}
          iconBg="bg-indigo-500/15"
          iconColor="text-indigo-400"
          subtitle={`${overview.activeProjects} active`}
          to="/projects"
        />
        <StatCard
          title="Total Tasks"
          value={overview.totalTasks}
          icon={CheckSquare}
          iconBg="bg-blue-500/15"
          iconColor="text-blue-400"
          subtitle={`${overview.cancelledTasks} cancelled`}
          to="/tasks"
        />
        <StatCard
          title="Completed Tasks"
          value={overview.completedTasks}
          icon={CheckCircle2}
          iconBg="bg-emerald-500/15"
          iconColor="text-emerald-400"
          subtitle={`${overview.completedThisWeek} this week`}
          to="/tasks?status=COMPLETED"
        />
        <StatCard
          title="Pending Tasks"
          value={overview.pendingTasks}
          icon={ListTodo}
          iconBg="bg-amber-500/15"
          iconColor="text-amber-400"
          subtitle={overview.overdueTasks > 0 ? `${overview.overdueTasks} overdue` : 'On track'}
          to="/tasks?status=TODO"
        />
        <StatCard
          title="Productivity Score"
          value={`${overview.productivityScore}/100`}
          icon={Gauge}
          iconBg="bg-purple-500/15"
          iconColor="text-purple-400"
          delta={overview.productivityScoreDelta}
          deltaSuffix=" pts"
          subtitle="vs previous week"
          to="/analytics"
        />
        <StatCard
          title="Completed Today"
          value={overview.tasksCompletedToday}
          icon={Target}
          iconBg="bg-cyan-500/15"
          iconColor="text-cyan-400"
          delta={overview.tasksCompletedTodayDelta}
          subtitle={`goal: ${overview.dailyProductivityGoal}/day`}
          to="/tasks?status=COMPLETED"
        />
        <StatCard
          title="Weekly Completion Rate"
          value={`${overview.weeklyCompletionRate}%`}
          icon={TrendingUp}
          iconBg="bg-emerald-500/15"
          iconColor="text-emerald-400"
          delta={overview.weeklyCompletionRateDelta}
          deltaSuffix="%"
          subtitle="vs last week"
          to="/analytics"
        />
        <StatCard
          title="Avg. Completion Time"
          value={`${overview.avgCompletionTimeHours}h`}
          icon={Hourglass}
          iconBg="bg-rose-500/15"
          iconColor="text-rose-400"
          subtitle="created → completed"
          to="/analytics"
        />
      </div>

      {/* Productivity Formula Note */}
      {formulaDesc && (
        <div className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-2.5 text-xs text-muted-foreground flex items-center gap-2">
          <Clock className="h-3.5 w-3.5 text-primary shrink-0" />
          <span>
            <strong className="text-foreground">Productivity Score Formula:</strong> {formulaDesc}
          </span>
        </div>
      )}

      {/* 6 Required Recharts Productivity Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <DailyProductivityChart data={productivity.daily} />
        <WeeklyTaskCompletionChart data={productivity.weekly} />
        <MonthlyProductivityTrendChart data={productivity.monthly} />
        <TaskStatusDistributionChart data={taskStats.byStatus} />
        <ProjectProgressChart projects={projectStats} />
        <WorkloadDistributionChart projects={projectStats} byPriority={taskStats.byPriority} />
      </div>

      {/* Recent Activity */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Latest persisted actions in your developer workspace</CardDescription>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/activity">View all</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {activities.length === 0 ? (
            <p className="text-xs text-muted-foreground py-6 text-center">
              No activity recorded yet. Create a project or task to get started.
            </p>
          ) : (
            <div className="divide-y divide-border/50">
              {activities.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <ActivityIcon className="h-3 w-3" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-foreground/95 leading-snug">{item.description}</p>
                      {item.project && (
                        <p className="text-[11px] text-muted-foreground mt-0.5">{item.project.name}</p>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted-foreground whitespace-nowrap">
                    {formatRelativeTime(item.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
