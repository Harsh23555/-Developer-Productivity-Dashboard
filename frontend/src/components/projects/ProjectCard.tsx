import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, Clock, Edit2, FolderKanban, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn, formatDate, formatDuration, STATUS_LABELS, STATUS_STYLES } from '@/lib/utils';
import type { Project } from '@/types';

interface ProjectCardProps {
  project: Project;
  onEdit: (project: Project) => void;
  onDelete: (project: Project) => void;
}

export function ProjectCard({ project, onEdit, onDelete }: ProjectCardProps) {
  return (
    <Card className="group flex flex-col justify-between transition-all hover:border-primary/40 hover:shadow-md hover:shadow-primary/5">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <FolderKanban className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <Link
                to={`/projects/${project.id}`}
                className="block truncate text-sm font-semibold hover:text-primary transition-colors"
              >
                {project.name}
              </Link>
              <span
                className={cn(
                  'mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium',
                  STATUS_STYLES[project.status]
                )}
              >
                {STATUS_LABELS[project.status]}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => onEdit(project)}
              aria-label={`Edit ${project.name}`}
            >
              <Edit2 className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-destructive"
              onClick={() => onDelete(project)}
              aria-label={`Delete ${project.name}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
        {project.description && (
          <p className="mt-2.5 line-clamp-2 text-xs text-muted-foreground leading-relaxed">
            {project.description}
          </p>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Progress</span>
            <span className="font-semibold font-mono">{project.progress}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-500',
                project.progress === 100 ? 'bg-emerald-500' : 'bg-gradient-to-r from-indigo-500 to-blue-500'
              )}
              style={{ width: `${project.progress}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/40 p-2.5 text-center">
          <div>
            <p className="text-xs font-semibold font-mono text-emerald-400">{project.completedTasks}</p>
            <p className="text-[10px] text-muted-foreground">Completed</p>
          </div>
          <div>
            <p className="text-xs font-semibold font-mono text-blue-400">{project.pendingTasks}</p>
            <p className="text-[10px] text-muted-foreground">Pending</p>
          </div>
          <div>
            <p className="text-xs font-semibold font-mono">{project.totalTasks}</p>
            <p className="text-[10px] text-muted-foreground">Total</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground pt-1 border-t border-border/50">
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            {project.deadline ? `Due ${formatDate(project.deadline)}` : 'No deadline'}
          </span>
          {project.totalWorkSeconds !== undefined && project.totalWorkSeconds > 0 ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {formatDuration(project.totalWorkSeconds)}
            </span>
          ) : (
            <Link
              to={`/projects/${project.id}`}
              className="inline-flex items-center gap-1 text-primary hover:underline font-medium"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              View details
            </Link>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
