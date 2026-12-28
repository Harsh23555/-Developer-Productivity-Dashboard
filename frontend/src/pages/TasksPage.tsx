import { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Columns3,
  Edit2,
  Plus,
  Trash2,
  CheckSquare,
} from 'lucide-react';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { SearchBar } from '@/components/shared/SearchBar';
import { EmptyState } from '@/components/shared/EmptyState';
import { ListSkeleton } from '@/components/shared/LoadingSkeleton';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { TaskFormModal } from '@/components/tasks/TaskFormModal';
import { TaskDetailModal } from '@/components/tasks/TaskDetailModal';
import {
  cn,
  formatDate,
  isDueOverdue,
  PRIORITY_LABELS,
  PRIORITY_STYLES,
  STATUS_LABELS,
  STATUS_STYLES,
} from '@/lib/utils';
import type { Pagination, Project, Task, TaskPriority, TaskStatus } from '@/types';

export function TasksPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(searchParams.get('status') || '');
  const [priorityFilter, setPriorityFilter] = useState<string>('');
  const [dueFilter, setDueFilter] = useState<string>('all');
  const [projectFilter, setProjectFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [detailTask, setDetailTask] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);

  const projectsQ = useQuery({
    queryKey: ['projects', 'all'],
    queryFn: () => api.get<{ projects: Project[] }>('/projects'),
  });

  const tasksQ = useQuery({
    queryKey: [
      'tasks',
      { search, statusFilter, priorityFilter, dueFilter, projectFilter, sortBy, sortOrder, page },
    ],
    queryFn: () =>
      api.get<{ tasks: Task[]; pagination: Pagination }>('/tasks', {
        search: search || undefined,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        dueFilter: dueFilter !== 'all' ? dueFilter : undefined,
        projectId: projectFilter || undefined,
        sortBy,
        sortOrder,
        page,
        limit: 12,
      }),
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
      toast.success(editing ? 'Task updated' : 'Task created');
      setModalOpen(false);
      setEditing(null);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to save task'),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TaskStatus }) =>
      api.patch(`/tasks/${id}/status`, { status }),
    onSuccess: (_res, vars) => {
      toast.success(vars.status === 'COMPLETED' ? 'Task completed!' : 'Task status updated');
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to update status'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.delete(`/tasks/${id}`),
    onSuccess: () => {
      toast.success('Task deleted');
      setDeleting(null);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to delete task'),
  });

  const tasks = tasksQ.data?.tasks ?? [];
  const pagination = tasksQ.data?.pagination;
  const projects = projectsQ.data?.projects ?? [];

  const resetPage = () => setPage(1);

  return (
    <div className="space-y-5">
      {/* Header action row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchBar
          value={search}
          onChange={(v) => {
            setSearch(v);
            resetPage();
          }}
          placeholder="Search tasks or tags..."
          className="w-full sm:max-w-sm"
        />
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to="/kanban">
              <Columns3 className="h-4 w-4" />
              Kanban View
            </Link>
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New Task
          </Button>
        </div>
      </div>

      {/* Filters panel */}
      <Card className="p-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              resetPage();
            }}
          >
            <option value="">All Statuses</option>
            <option value="TODO">To Do</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </Select>

          <Select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              resetPage();
            }}
          >
            <option value="">All Priorities</option>
            <option value="URGENT">Urgent</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </Select>

          <Select
            aria-label="Filter by due date"
            value={dueFilter}
            onChange={(e) => {
              setDueFilter(e.target.value);
              resetPage();
            }}
          >
            <option value="all">Any Due Date</option>
            <option value="today">Due Today</option>
            <option value="overdue">Overdue</option>
            <option value="upcoming">Upcoming</option>
            <option value="no_date">No Due Date</option>
          </Select>

          <Select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => {
              setProjectFilter(e.target.value);
              resetPage();
            }}
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Sort tasks"
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [field, order] = e.target.value.split(':');
              setSortBy(field);
              setSortOrder(order as 'asc' | 'desc');
              resetPage();
            }}
          >
            <option value="createdAt:desc">Newest first</option>
            <option value="createdAt:asc">Oldest first</option>
            <option value="dueDate:asc">Due date (soonest)</option>
            <option value="priority:desc">Priority (high → low)</option>
            <option value="title:asc">Title (A–Z)</option>
          </Select>
        </div>
      </Card>

      {/* Responsive task table */}
      {tasksQ.isLoading ? (
        <ListSkeleton rows={7} />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No tasks found"
          description="Create a task or adjust your filters to see development items here."
          actionLabel="Create Task"
          onAction={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto subtle-scrollbar">
            <table className="w-full text-left text-xs min-w-[760px]">
              <thead className="border-b border-border/70 bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-3 pl-4 pr-2 w-10">Done</th>
                  <th className="py-3 px-3">Task</th>
                  <th className="py-3 px-3">Project</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Priority</th>
                  <th className="py-3 px-3">Due Date</th>
                  <th className="py-3 pl-3 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {tasks.map((task) => {
                  const completed = task.status === 'COMPLETED';
                  const overdue = isDueOverdue(task.dueDate, task.status);
                  return (
                    <tr
                      key={task.id}
                      onClick={() => setDetailTask(task)}
                      className="cursor-pointer transition-colors hover:bg-accent/40"
                    >
                      <td className="py-3 pl-4 pr-2" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          aria-label={completed ? `Reopen ${task.title}` : `Complete ${task.title}`}
                          onClick={() => statusMut.mutate({ id: task.id, status: completed ? 'TODO' : 'COMPLETED' })}
                          className="text-muted-foreground hover:text-emerald-400 transition-colors"
                        >
                          {completed ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                          ) : (
                            <Circle className="h-4 w-4" />
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-3 max-w-[300px]">
                        <p className={cn('font-medium truncate', completed && 'line-through text-muted-foreground')}>
                          {task.title}
                        </p>
                        {task.tags.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {task.tags.slice(0, 3).map((tag) => (
                              <Badge key={tag} variant="secondary" className="px-1.5 py-0 text-[10px]">
                                #{tag}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-muted-foreground truncate max-w-[160px]">
                        {task.project?.name || '—'}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap',
                            STATUS_STYLES[task.status]
                          )}
                        >
                          {STATUS_LABELS[task.status]}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap',
                            PRIORITY_STYLES[task.priority]
                          )}
                        >
                          {PRIORITY_LABELS[task.priority]}
                        </span>
                      </td>
                      <td className={cn('py-3 px-3 whitespace-nowrap', overdue ? 'text-destructive font-medium' : 'text-muted-foreground')}>
                        {task.dueDate ? formatDate(task.dueDate) : '—'}
                      </td>
                      <td className="py-3 pl-3 pr-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            aria-label={`Edit ${task.title}`}
                            onClick={() => {
                              setEditing(task);
                              setModalOpen(true);
                            }}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            aria-label={`Delete ${task.title}`}
                            onClick={() => setDeleting(task)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border/60 px-4 py-3 text-xs text-muted-foreground">
              <span>
                Page {pagination.page} of {pagination.totalPages} · {pagination.total} tasks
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

      <TaskFormModal
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) setEditing(null);
        }}
        task={editing}
        projects={projects}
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
        description="This task will be permanently deleted from PostgreSQL."
        confirmLabel="Delete Task"
        isLoading={deleteMut.isPending}
        onConfirm={() => deleting && deleteMut.mutate(deleting.id)}
      />
    </div>
  );
}
