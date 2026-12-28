import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Edit2,
  Plus,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ListSkeleton } from '@/components/shared/LoadingSkeleton';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { ProjectFormModal, type ProjectFormValues } from '@/components/projects/ProjectFormModal';
import { TaskFormModal } from '@/components/tasks/TaskFormModal';
import { TaskDetailModal } from '@/components/tasks/TaskDetailModal';
import { TaskCard } from '@/components/tasks/TaskCard';
import { cn, formatDate, formatDuration, STATUS_LABELS, STATUS_STYLES } from '@/lib/utils';
import type { Project, Task, TaskPriority, TaskStatus } from '@/types';

export function ProjectDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [deleteProjectOpen, setDeleteProjectOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [detailTask, setDetailTask] = useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);

  const projectQ = useQuery({
    queryKey: ['projects', id],
    queryFn: () => api.get<{ project: Project }>(`/projects/${id}`),
    enabled: Boolean(id),
  });

  const allProjectsQ = useQuery({
    queryKey: ['projects', 'all'],
    queryFn: () => api.get<{ projects: Project[] }>('/projects'),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['projects'] });
    void queryClient.invalidateQueries({ queryKey: ['tasks'] });
    void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    void queryClient.invalidateQueries({ queryKey: ['activity'] });
  };

  const updateProjectMut = useMutation({
    mutationFn: (values: ProjectFormValues) =>
      api.put(`/projects/${id}`, {
        ...values,
        startDate: values.startDate || null,
        deadline: values.deadline || null,
      }),
    onSuccess: () => {
      toast.success('Project updated');
      setEditProjectOpen(false);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to update project'),
  });

  const deleteProjectMut = useMutation({
    mutationFn: () => api.delete(`/projects/${id}`),
    onSuccess: () => {
      toast.success('Project deleted');
      invalidate();
      navigate('/projects');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to delete project'),
  });

  const saveTaskMut = useMutation({
    mutationFn: (values: {
      title: string;
      description?: string;
      status: TaskStatus;
      priority: TaskPriority;
      dueDate?: string | null;
      projectId?: string | null;
      tags: string[];
    }) => (editingTask ? api.put(`/tasks/${editingTask.id}`, values) : api.post('/tasks', values)),
    onSuccess: () => {
      toast.success(editingTask ? 'Task updated' : 'Task added to project');
      setTaskModalOpen(false);
      setEditingTask(null);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to save task'),
  });

  const statusTaskMut = useMutation({
    mutationFn: ({ taskId, status }: { taskId: string; status: TaskStatus }) =>
      api.patch(`/tasks/${taskId}/status`, { status }),
    onSuccess: () => {
      invalidate();
    },
  });

  const deleteTaskMut = useMutation({
    mutationFn: (taskId: string) => api.delete(`/tasks/${taskId}`),
    onSuccess: () => {
      toast.success('Task deleted');
      setDeletingTask(null);
      invalidate();
    },
  });

  if (projectQ.isLoading) return <ListSkeleton rows={6} />;

  const project = projectQ.data?.project;
  if (!project) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm font-medium">Project not found</p>
        <Button asChild size="sm" className="mt-4">
          <Link to="/projects">Back to Projects</Link>
        </Button>
      </Card>
    );
  }

  const tasks = project.tasks ?? [];
  const sessions = project.workSessions ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" asChild aria-label="Back to projects">
            <Link to="/projects">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold tracking-tight">{project.name}</h2>
              <span
                className={cn(
                  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium',
                  STATUS_STYLES[project.status]
                )}
              >
                {STATUS_LABELS[project.status]}
              </span>
            </div>
            {project.description && (
              <p className="mt-1 text-xs text-muted-foreground max-w-2xl">{project.description}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditProjectOpen(true)}>
            <Edit2 className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="text-destructive border-destructive/30 hover:bg-destructive/10"
            onClick={() => setDeleteProjectOpen(true)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditingTask(null);
              setTaskModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Task
          </Button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Progress</p>
            <p className="mt-1 text-2xl font-bold font-mono">{project.progress}%</p>
            <div className="mt-2 h-2 w-full rounded-full bg-secondary overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all"
                style={{ width: `${project.progress}%` }}
              />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Tasks Completed
            </p>
            <p className="mt-1 text-2xl font-bold font-mono">
              {project.completedTasks} <span className="text-sm text-muted-foreground">/ {project.totalTasks}</span>
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">{project.pendingTasks} remaining</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5 text-primary" /> Timeline
            </p>
            <p className="mt-1 text-sm font-semibold">
              {project.deadline ? `Due ${formatDate(project.deadline)}` : 'No deadline'}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Started {formatDate(project.startDate || project.createdAt)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-blue-400" /> Time Logged
            </p>
            <p className="mt-1 text-2xl font-bold font-mono">
              {formatDuration(project.totalWorkSeconds ?? 0)}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">{sessions.length} work sessions</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle>Associated Tasks ({tasks.length})</CardTitle>
              <CardDescription>Click any task to inspect details or toggle completion</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {tasks.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No tasks linked to this project yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {tasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={{ ...task, project: { id: project.id, name: project.name, status: project.status } }}
                    onClick={(t) => setDetailTask(t)}
                    onToggleComplete={(t, status) => statusTaskMut.mutate({ taskId: t.id, status })}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Recent Work Sessions</CardTitle>
            <CardDescription>Time entries logged against this project</CardDescription>
          </CardHeader>
          <CardContent>
            {sessions.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No work sessions logged yet.
              </p>
            ) : (
              <div className="space-y-3">
                {sessions.slice(0, 8).map((s) => (
                  <div key={s.id} className="rounded-lg bg-muted/35 p-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium truncate">{s.title || s.category}</span>
                      <span className="font-mono text-primary shrink-0">{formatDuration(s.durationSeconds)}</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">{formatDate(s.startTime, 'MMM d, h:mm a')}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <ProjectFormModal
        open={editProjectOpen}
        onOpenChange={setEditProjectOpen}
        project={project}
        isSubmitting={updateProjectMut.isPending}
        onSubmit={(values) => updateProjectMut.mutate(values)}
      />

      <ConfirmDialog
        open={deleteProjectOpen}
        onOpenChange={setDeleteProjectOpen}
        title={`Delete "${project.name}"?`}
        description="Associated tasks will remain available as unassigned tasks."
        confirmLabel="Delete Project"
        isLoading={deleteProjectMut.isPending}
        onConfirm={() => deleteProjectMut.mutate()}
      />

      <TaskFormModal
        open={taskModalOpen}
        onOpenChange={setTaskModalOpen}
        task={editingTask}
        projects={allProjectsQ.data?.projects ?? [project]}
        defaultProjectId={project.id}
        isSubmitting={saveTaskMut.isPending}
        onSubmit={(values) => saveTaskMut.mutate(values)}
      />

      <TaskDetailModal
        open={Boolean(detailTask)}
        onOpenChange={(open) => !open && setDetailTask(null)}
        task={detailTask}
        onEdit={(t) => {
          setEditingTask(t);
          setTaskModalOpen(true);
        }}
        onDelete={(t) => setDeletingTask(t)}
        onStatusChange={(t, status) => statusTaskMut.mutate({ taskId: t.id, status })}
      />

      <ConfirmDialog
        open={Boolean(deletingTask)}
        onOpenChange={(open) => !open && setDeletingTask(null)}
        title={`Delete "${deletingTask?.title}"?`}
        description="This action cannot be undone."
        confirmLabel="Delete Task"
        isLoading={deleteTaskMut.isPending}
        onConfirm={() => deletingTask && deleteTaskMut.mutate(deletingTask.id)}
      />
    </div>
  );
}
