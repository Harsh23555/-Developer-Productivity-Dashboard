import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Clock, CheckCircle2, Gauge, Info, Target, Timer } from 'lucide-react';
import { api } from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { DashboardSkeleton } from '@/components/shared/LoadingSkeleton';
import {
  DailyProductivityChart,
  MonthlyProductivityTrendChart,
  ProjectProgressChart,
  TaskStatusDistributionChart,
  WeeklyTaskCompletionChart,
  WorkloadDistributionChart,
} from '@/components/charts/ProductivityCharts';
import type { ProductivityAnalytics, ProjectAnalytics, TaskAnalytics } from '@/types';

type RangeKey = 'today' | '7d' | '30d' | 'month' | 'custom';

export function AnalyticsPage() {
  const [range, setRange] = useState<RangeKey>('7d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const productivityQ = useQuery({
    queryKey: ['analytics', 'productivity', range, customFrom, customTo],
    queryFn: () =>
      api.get<ProductivityAnalytics>('/analytics/productivity', {
        range,
        from: range === 'custom' && customFrom ? customFrom : undefined,
        to: range === 'custom' && customTo ? customTo : undefined,
      }),
    enabled: range !== 'custom' || Boolean(customFrom && customTo),
  });

  const tasksQ = useQuery({
    queryKey: ['analytics', 'tasks'],
    queryFn: () => api.get<TaskAnalytics>('/analytics/tasks'),
  });

  const projectsQ = useQuery({
    queryKey: ['analytics', 'projects'],
    queryFn: () => api.get<ProjectAnalytics>('/analytics/projects'),
  });

  if (productivityQ.isLoading || tasksQ.isLoading || projectsQ.isLoading) {
    return <DashboardSkeleton />;
  }

  const prod = productivityQ.data;
  const taskStats = tasksQ.data;
  const projectStats = projectsQ.data?.projects ?? [];

  return (
    <div className="space-y-6">
      {/* Range Filters */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm font-medium">
            <BarChart3 className="h-4 w-4 text-primary" />
            <span>Date Range Filter</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Select date range"
              value={range}
              onChange={(e) => setRange(e.target.value as RangeKey)}
              className="w-44"
            >
              <option value="today">Today</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="month">This month</option>
              <option value="custom">Custom range</option>
            </Select>
            {range === 'custom' && (
              <>
                <Input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="w-36"
                  aria-label="Start date"
                />
                <span className="text-xs text-muted-foreground">to</span>
                <Input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="w-36"
                  aria-label="End date"
                />
              </>
            )}
          </div>
        </div>
      </Card>

      {prod && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Gauge className="h-3.5 w-3.5 text-purple-400" /> Score
                </p>
                <p className="mt-1 text-2xl font-bold font-mono">{prod.summary.productivityScore}/100</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Completed
                </p>
                <p className="mt-1 text-2xl font-bold font-mono">{prod.summary.completedTasks}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Target className="h-3.5 w-3.5 text-blue-400" /> Completion Rate
                </p>
                <p className="mt-1 text-2xl font-bold font-mono">{prod.summary.completionRate}%</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-indigo-400" /> Work Time
                </p>
                <p className="mt-1 text-2xl font-bold font-mono">{prod.summary.workHours}h</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Timer className="h-3.5 w-3.5 text-amber-400" /> Focus Time
                </p>
                <p className="mt-1 text-2xl font-bold font-mono">{prod.summary.focusMinutes}m</p>
              </CardContent>
            </Card>
          </div>

          <div className="rounded-lg border border-primary/25 bg-primary/5 p-3.5 text-xs flex items-start gap-2.5">
            <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-foreground">How Productivity Score is Calculated</p>
              <p className="text-muted-foreground mt-0.5">{prod.formula}</p>
              <p className="text-muted-foreground mt-0.5">
                Current target: <strong className="text-foreground">{prod.summary.dailyProductivityGoal} tasks/day</strong> and 60 minutes/day baseline work or focus time (configurable in Settings).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <DailyProductivityChart data={prod.daily} />
            <WeeklyTaskCompletionChart data={prod.weekly} />
            <MonthlyProductivityTrendChart data={prod.monthly} />
            {taskStats && <TaskStatusDistributionChart data={taskStats.byStatus} />}
            <ProjectProgressChart projects={projectStats} />
            {taskStats && <WorkloadDistributionChart projects={projectStats} byPriority={taskStats.byPriority} />}
          </div>

          {taskStats && taskStats.topTags.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle>Most Used Tags</CardTitle>
                <CardDescription>Distribution of work themes across your tasks</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {taskStats.topTags.map((t) => (
                  <Badge key={t.tag} variant="secondary" className="px-3 py-1 text-xs">
                    #{t.tag} <span className="ml-1.5 font-mono text-primary">{t.count}</span>
                  </Badge>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
