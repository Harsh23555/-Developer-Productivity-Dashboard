import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Flag, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { TaskFormModal } from '@/components/tasks/TaskFormModal';
import { TaskDetailModal } from '@/components/tasks/TaskDetailModal';
import { cn, PRIORITY_LABELS, STATUS_STYLES } from '@/lib/utils';
import type { Project, Task, TaskPriority, TaskStatus } from '@/types';

type CalendarView = 'month' | 'week' | 'day';

export function CalendarPage() {
  const queryClient = useQueryClient();
  const [view, setView] = useState<CalendarView>('month');
  const [cursor, setCursor] = useState(new Date());

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedDateStr, setSelectedDateStr] = useState('');
  const [editing, setEditing] = useState<Task | null>(null);
  const [detailTask, setDetailTask] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);

  const tasksQ = useQuery({
    queryKey: ['tasks', 'calendar'],
    queryFn: () => api.get<{ tasks: Task[] }>('/tasks', { limit: 200 }),
  });
  const projectsQ = useQuery({
    queryKey: ['projects', 'all'],
    queryFn: () => api.get<{ projects: Project[] }>('/projects'),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['tasks'] });
    void queryClient.invalidateQueries({ queryKey: ['projects'] });
    void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    void queryClient.invalidateQueries({ queryKey: ['activity'] });
  };

  const saveMut = useMutation({
    mutationFn: (values: {
      title: string;
      description?: string;
      status: TaskStatus;
      priority: TaskPriority;
      dueDate?: string | null;
      projectId?: string | null;
      tags: string[];
    }) => (editing ? api.put(`/tasks/${editing.id}`, values) : api.post('/tasks', values)),
    onSuccess: () => {
      toast.success(editing ? 'Task updated' : 'Task scheduled');
      setModalOpen(false);
      setEditing(null);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to save task'),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TaskStatus }) =>
      api.patch(`/tasks/${id}/status`, { status }),
    onSuccess: invalidate,
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.delete(`/tasks/${id}`),
    onSuccess: () => {
      toast.success('Task deleted');
      setDeleting(null);
      invalidate();
    },
  });

  const tasks = tasksQ.data?.tasks ?? [];
  const projects = projectsQ.data?.projects ?? [];

  const days = useMemo(() => {
    if (view === 'day') return [cursor];
    if (view === 'week') {
      const start = startOfWeek(cursor);
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    const start = startOfWeek(startOfMonth(cursor));
    const end = endOfWeek(endOfMonth(cursor));
    const out: Date[] = [];
    let d = start;
    while (d <= end) {
      out.push(d);
      d = addDays(d, 1);
    }
    return out;
  }, [view, cursor]);

  const navigatePrev = () => {
    if (view === 'month') setCursor((d) => subMonths(d, 1));
    else if (view === 'week') setCursor((d) => subWeeks(d, 1));
    else setCursor((d) => addDays(d, -1));
  };

  const navigateNext = () => {
    if (view === 'month') setCursor((d) => addMonths(d, 1));
    else if (view === 'week') setCursor((d) => addWeeks(d, 1));
    else setCursor((d) => addDays(d, 1));
  };

  const openAddForDate = (day: Date) => {
    setEditing(null);
    setSelectedDateStr(format(day, 'yyyy-MM-dd'));
    setModalOpen(true);
  };

  const getItemsForDay = (day: Date) => ({
    tasks: tasks.filter((t) => t.dueDate && isSameDay(new Date(t.dueDate), day)),
    deadlines: projects.filter((p) => p.deadline && isSameDay(new Date(p.deadline), day)),
  });

  const heading =
    view === 'month'
      ? format(cursor, 'MMMM yyyy')
      : view === 'week'
        ? `${format(days[0], 'MMM d')} – ${format(days[6], 'MMM d, yyyy')}`
        : format(cursor, 'EEEE, MMMM d, yyyy');

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={navigatePrev} aria-label="Previous period">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCursor(new Date())}>
            Today
          </Button>
          <Button variant="outline" size="icon" onClick={navigateNext} aria-label="Next period">
            <ChevronRight className="h-4 w-4" />
          </Button>
          <h2 className="ml-2 text-base sm:text-lg font-semibold">{heading}</h2>
        </div>

        <div className="flex items-center gap-2">
          <Tabs value={view} onValueChange={(v) => setView(v as CalendarView)}>
            <TabsList>
              <TabsTrigger value="month">Month</TabsTrigger>
              <TabsTrigger value="week">Week</TabsTrigger>
              <TabsTrigger value="day">Day</TabsTrigger>
            </TabsList>
          </Tabs>
          <Button size="sm" onClick={() => openAddForDate(cursor)}>
            <Plus className="h-4 w-4" />
            Add Task
          </Button>
        </div>
      </div>

      {view === 'day' ? (
        <Card className="p-5 space-y-4">
          {(() => {
            const { tasks: dayTasks, deadlines } = getItemsForDay(cursor);
            if (dayTasks.length === 0 && deadlines.length === 0) {
              return (
                <div className="py-10 text-center space-y-3">
                  <p className="text-sm text-muted-foreground">No tasks or project deadlines on this date.</p>
                  <Button size="sm" onClick={() => openAddForDate(cursor)}>
                    <Plus className="h-4 w-4" />
                    Schedule Task
                  </Button>
                </div>
              );
            }
            return (
              <div className="space-y-4">
                {deadlines.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-amber-400">
                      Project Deadlines
                    </p>
                    {deadlines.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs"
                      >
                        <Flag className="h-3.5 w-3.5 text-amber-400" />
                        <span className="font-medium">{p.name}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Tasks Due ({dayTasks.length})
                  </p>
                  {dayTasks.map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => setDetailTask(task)}
                      className="w-full flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 text-left text-xs hover:border-primary/40 transition-colors"
                    >
                      <div>
                        <p className="font-medium">{task.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {task.project?.name || 'Unassigned'} · {PRIORITY_LABELS[task.priority]}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'rounded-full border px-2 py-0.5 text-[10px] font-medium',
                          STATUS_STYLES[task.status]
                        )}
                      >
                        {task.status.replace('_', ' ')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto subtle-scrollbar">
            <div className="min-w-[680px]">
              <div className="grid grid-cols-7 border-b border-border/70 bg-muted/40">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div
                    key={d}
                    className="py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-border/50">
                {days.map((day) => {
                  const { tasks: dayTasks, deadlines } = getItemsForDay(day);
                  const today = isSameDay(day, new Date());
                  const inMonth = view === 'week' || isSameMonth(day, cursor);
                  return (
                    <div
                      key={day.toISOString()}
                      onClick={() => openAddForDate(day)}
                      className={cn(
                        'p-2 cursor-pointer transition-colors hover:bg-accent/30',
                        view === 'month' ? 'min-h-[112px]' : 'min-h-[260px]',
                        !inMonth && 'opacity-40 bg-muted/15'
                      )}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span
                          className={cn(
                            'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium',
                            today ? 'bg-primary text-primary-foreground' : 'text-foreground/85'
                          )}
                        >
                          {format(day, 'd')}
                        </span>
                        {(dayTasks.length > 0 || deadlines.length > 0) && (
                          <span className="text-[10px] text-muted-foreground font-mono">
                            {dayTasks.length + deadlines.length}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        {deadlines.map((p) => (
                          <div
                            key={p.id}
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center gap-1 truncate rounded bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.5 text-[10px] text-amber-300"
                            title={`Deadline: ${p.name}`}
                          >
                            <Flag className="h-2.5 w-2.5 shrink-0" />
                            <span className="truncate">{p.name}</span>
                          </div>
                        ))}
                        {dayTasks.slice(0, view === 'month' ? 3 : 8).map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDetailTask(t);
                            }}
                            className={cn(
                              'w-full truncate rounded border px-1.5 py-0.5 text-left text-[10px] font-medium transition-opacity hover:opacity-80',
                              STATUS_STYLES[t.status]
                            )}
                          >
                            {t.title}
                          </button>
                        ))}
                        {view === 'month' && dayTasks.length > 3 && (
                          <p className="text-[10px] text-muted-foreground pl-1">
                            +{dayTasks.length - 3} more
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </Card>
      )}

      <TaskFormModal
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) setEditing(null);
        }}
        task={editing}
        projects={projects}
        defaultDueDate={selectedDateStr}
        isSubmitting={saveMut.isPending}
        onSubmit={(values) => saveMut.mutate(values)}
      />

      <TaskDetailModal
        open={Boolean(detailTask)}
        onOpenChange={(open) => !open && setDetailTask(null)}
        task={detailTask}
        onEdit={(t) => {
          setEditing(t);
          setModalOpen(true);
        }}
        onDelete={(t) => setDeleting(t)}
        onStatusChange={(t, status) => statusMut.mutate({ id: t.id, status })}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete "${deleting?.title}"?`}
        description="This action cannot be undone."
        confirmLabel="Delete Task"
        isLoading={deleteMut.isPending}
        onConfirm={() => deleting && deleteMut.mutate(deleting.id)}
      />
    </div>
  );
}
