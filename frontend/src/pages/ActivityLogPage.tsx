import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity as ActivityIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FolderKanban,
  Plus,
  RotateCcw,
  Settings,
  Timer,
  Trash2,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { ListSkeleton } from '@/components/shared/LoadingSkeleton';
import { EmptyState } from '@/components/shared/EmptyState';
import { formatDate, formatRelativeTime } from '@/lib/utils';
import type { Activity, ActivityType, Pagination, Project } from '@/types';

const iconMap: Record<ActivityType, { icon: React.ElementType; color: string; label: string }> = {
  TASK_CREATED: { icon: Plus, color: 'text-blue-400 bg-blue-500/15', label: 'Task Created' },
  TASK_UPDATED: { icon: ActivityIcon, color: 'text-indigo-400 bg-indigo-500/15', label: 'Task Updated' },
  TASK_COMPLETED: { icon: CheckCircle2, color: 'text-emerald-400 bg-emerald-500/15', label: 'Task Completed' },
  TASK_REOPENED: { icon: RotateCcw, color: 'text-amber-400 bg-amber-500/15', label: 'Task Reopened' },
  TASK_DELETED: { icon: Trash2, color: 'text-rose-400 bg-rose-500/15', label: 'Task Deleted' },
  PROJECT_CREATED: { icon: FolderKanban, color: 'text-indigo-400 bg-indigo-500/15', label: 'Project Created' },
  PROJECT_UPDATED: { icon: FolderKanban, color: 'text-blue-400 bg-blue-500/15', label: 'Project Updated' },
  PROJECT_DELETED: { icon: Trash2, color: 'text-rose-400 bg-rose-500/15', label: 'Project Deleted' },
  FOCUS_SESSION_COMPLETED: { icon: Timer, color: 'text-purple-400 bg-purple-500/15', label: 'Focus Session' },
  WORK_SESSION_COMPLETED: { icon: Clock, color: 'text-cyan-400 bg-cyan-500/15', label: 'Work Session' },
  SETTINGS_UPDATED: { icon: Settings, color: 'text-slate-400 bg-slate-500/15', label: 'Settings' },
};

export function ActivityLogPage() {
  const [typeFilter, setTypeFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [page, setPage] = useState(1);

  const projectsQ = useQuery({
    queryKey: ['projects', 'all'],
    queryFn: () => api.get<{ projects: Project[] }>('/projects'),
  });

  const activityQ = useQuery({
    queryKey: ['activity', 'list', { typeFilter, projectFilter, page }],
    queryFn: () =>
      api.get<{ activities: Activity[]; pagination: Pagination }>('/activity', {
        type: typeFilter || undefined,
        projectId: projectFilter || undefined,
        page,
        limit: 20,
      }),
  });

  const activities = activityQ.data?.activities ?? [];
  const pagination = activityQ.data?.pagination;

  return (
    <div className="space-y-5">
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Select
            aria-label="Filter by activity type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="w-full sm:w-56"
          >
            <option value="">All Activity Types</option>
            {Object.entries(iconMap).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => {
              setProjectFilter(e.target.value);
              setPage(1);
            }}
            className="w-full sm:w-56"
          >
            <option value="">All Projects</option>
            {(projectsQ.data?.projects ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {activityQ.isLoading ? (
        <ListSkeleton rows={8} />
      ) : activities.length === 0 ? (
        <EmptyState
          icon={ActivityIcon}
          title="No activity logs found"
          description="Actions such as creating projects, completing tasks, and finishing sessions appear here automatically."
        />
      ) : (
        <Card>
          <CardContent className="p-0 divide-y divide-border/50">
            {activities.map((item) => {
              const meta = iconMap[item.type] ?? {
                icon: ActivityIcon,
                color: 'text-primary bg-primary/15',
                label: item.type,
              };
              const Icon = meta.icon;
              return (
                <div key={item.id} className="flex flex-wrap items-start justify-between gap-3 p-4 text-xs">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${meta.color}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="text-[10px]">
                          {meta.label}
                        </Badge>
                        {item.project && (
                          <Badge variant="outline" className="text-[10px]">
                            {item.project.name}
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-foreground/95 leading-snug">{item.description}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 text-[11px] text-muted-foreground">
                    <p>{formatRelativeTime(item.createdAt)}</p>
                    <p>{formatDate(item.createdAt, 'MMM d, h:mm a')}</p>
                  </div>
                </div>
              );
            })}
          </CardContent>

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border/60 px-4 py-3 text-xs text-muted-foreground">
              <span>
                Page {pagination.page} of {pagination.totalPages} · {pagination.total} events
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
