import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderKanban, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { SearchBar } from '@/components/shared/SearchBar';
import { EmptyState } from '@/components/shared/EmptyState';
import { CardsGridSkeleton } from '@/components/shared/LoadingSkeleton';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { ProjectCard } from '@/components/projects/ProjectCard';
import { ProjectFormModal, type ProjectFormValues } from '@/components/projects/ProjectFormModal';
import type { Project, ProjectStatus } from '@/types';

export function ProjectsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ProjectStatus>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);

  const projectsQ = useQuery({
    queryKey: ['projects', { search, statusFilter }],
    queryFn: () =>
      api.get<{ projects: Project[] }>('/projects', {
        search: search || undefined,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
      }),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['projects'] });
    void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    void queryClient.invalidateQueries({ queryKey: ['activity'] });
  };

  const createMutation = useMutation({
    mutationFn: (values: ProjectFormValues) =>
      api.post<{ project: Project }>('/projects', {
        ...values,
        startDate: values.startDate || null,
        deadline: values.deadline || null,
      }),
    onSuccess: () => {
      toast.success('Project created');
      setModalOpen(false);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to create project'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: ProjectFormValues }) =>
      api.put<{ project: Project }>(`/projects/${id}`, {
        ...values,
        startDate: values.startDate || null,
        deadline: values.deadline || null,
      }),
    onSuccess: () => {
      toast.success('Project updated');
      setModalOpen(false);
      setEditing(null);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to update project'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/projects/${id}`),
    onSuccess: () => {
      toast.success('Project deleted');
      setDeleting(null);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to delete project'),
  });

  const projects = projectsQ.data?.projects ?? [];

  const handleSubmit = (values: ProjectFormValues) => {
    if (editing) {
      updateMutation.mutate({ id: editing.id, values });
    } else {
      createMutation.mutate(values);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search projects..."
            className="w-full sm:max-w-xs"
          />
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ProjectStatus)}
            aria-label="Filter projects by status"
            className="w-full sm:w-44"
          >
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="COMPLETED">Completed</option>
            <option value="ARCHIVED">Archived</option>
          </Select>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          New Project
        </Button>
      </div>

      {projectsQ.isLoading ? (
        <CardsGridSkeleton />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={search || statusFilter !== 'ALL' ? 'No matching projects' : 'No projects yet'}
          description={
            search || statusFilter !== 'ALL'
              ? 'Try clearing your search or status filter.'
              : 'Create your first project to organize tasks, milestones, and logged work sessions.'
          }
          actionLabel="Create Project"
          onAction={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              onEdit={(p) => {
                setEditing(p);
                setModalOpen(true);
              }}
              onDelete={(p) => setDeleting(p)}
            />
          ))}
        </div>
      )}

      <ProjectFormModal
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) setEditing(null);
        }}
        project={editing}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onSubmit={handleSubmit}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete "${deleting?.name}"?`}
        description="This project will be permanently removed. Associated tasks will be kept as unassigned so your history stays intact."
        confirmLabel="Delete Project"
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </div>
  );
}
