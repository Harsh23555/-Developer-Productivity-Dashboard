import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { List, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { ListSkeleton } from '@/components/shared/LoadingSkeleton';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { TaskCard } from '@/components/tasks/TaskCard';
import { TaskFormModal } from '@/components/tasks/TaskFormModal';
import { TaskDetailModal } from '@/components/tasks/TaskDetailModal';
import { cn } from '@/lib/utils';
import type { Project, Task, TaskPriority, TaskStatus } from '@/types';

const columns: Array<{ status: TaskStatus; label: string; dotColor: string; accent: string }> = [
  { status: 'TODO', label: 'To Do', dotColor: 'bg-slate-400', accent: 'border-t-slate-400' },
  { status: 'IN_PROGRESS', label: 'In Progress', dotColor: 'bg-blue-500', accent: 'border-t-blue-500' },
  { status: 'COMPLETED', label: 'Completed', dotColor: 'bg-emerald-500', accent: 'border-t-emerald-500' },
  { status: 'CANCELLED', label: 'Cancelled', dotColor: 'bg-rose-500', accent: 'border-t-rose-500' },
];

export function KanbanPage() {
  const queryClient = useQueryClient();
  const [projectFilter, setProjectFilter] = useState('');
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dropColumn, setDropColumn] = useState<TaskStatus | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [defaultStatus, setDefaultStatus] = useState<TaskStatus>('TODO');
  const [editing, setEditing] = useState<Task | null>(null);
  const [detailTask, setDetailTask] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);

  const projectsQ = useQuery({
    queryKey: ['projects', 'all'],
    queryFn: () => api.get<{ projects: Project[] }>('/projects'),
  });

  const tasksQ = useQuery({
    queryKey: ['tasks', 'kanban', { projectFilter }],
    queryFn: () =>
      api.get<{ tasks: Task[] }>('/tasks', {
        projectId: projectFilter || undefined,
        limit: 200,
      }),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['tasks'] });
    void queryClient.invalidateQueries({ queryKey: ['projects'] });
    void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    void queryClient.invalidateQueries({ queryKey: ['activity'] });
  };

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TaskStatus }) =>
      api.patch(`/tasks/${id}/status`, { status }),
    onSuccess: (_res, vars) => {
      toast.success(`Moved to ${vars.status.replace('_', ' ')}`);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to move task'),
  });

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
      toast.success(editing ? 'Task updated' : 'Task created');
      setModalOpen(false);
      setEditing(null);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to save task'),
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

  const handleDrop = (targetStatus: TaskStatus) => {
    setDropColumn(null);
    if (!draggedTaskId) return;
    const task = tasks.find((t) => t.id === draggedTaskId);
    setDraggedTaskId(null);
    if (!task || task.status === targetStatus) return;
    statusMut.mutate({ id: task.id, status: targetStatus });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Select
            aria-label="Filter board by project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="w-56"
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <span className="hidden sm:inline text-xs text-muted-foreground">
            Drag cards between columns to update status
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to="/tasks">
              <List className="h-4 w-4" />
              List View
            </Link>
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setDefaultStatus('TODO');
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New Task
          </Button>
        </div>
      </div>

      {tasksQ.isLoading ? (
        <ListSkeleton rows={6} />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4 items-start">
          {columns.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.status);
            return (
              <div
                key={col.status}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropColumn(col.status);
                }}
                onDragLeave={() => setDropColumn((c) => (c === col.status ? null : c))}
                onDrop={() => handleDrop(col.status)}
                className={cn(
                  'rounded-xl border border-border/80 border-t-2 bg-muted/25 p-3 min-h-[340px] flex flex-col gap-3 transition-colors',
                  col.accent,
                  dropColumn === col.status && 'ring-2 ring-primary/50 bg-primary/5'
                )}
              >
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className={cn('h-2 w-2 rounded-full', col.dotColor)} />
                    <h3 className="text-xs font-semibold uppercase tracking-wide">{col.label}</h3>
                    <span className="rounded-full bg-card px-2 py-0.5 text-[10px] font-mono text-muted-foreground border border-border/60">
                      {colTasks.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label={`Add task to ${col.label}`}
                    onClick={() => {
                      setEditing(null);
                      setDefaultStatus(col.status);
                      setModalOpen(true);
                    }}
                    className="rounded p-1 text-muted-foreground hover:bg-card hover:text-foreground transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex-1 space-y-2.5">
                  {colTasks.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border/60 py-8 text-center text-[11px] text-muted-foreground">
                      Drop tasks here
                    </div>
                  ) : (
                    colTasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        draggable
                        onDragStart={(_e, t) => setDraggedTaskId(t.id)}
                        onClick={(t) => setDetailTask(t)}
                        onToggleComplete={(t, status) => statusMut.mutate({ id: t.id, status })}
                      />
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TaskFormModal
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) setEditing(null);
        }}
        task={editing}
        projects={projects}
        defaultStatus={defaultStatus}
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
