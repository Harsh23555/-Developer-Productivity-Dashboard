import { Calendar, CheckCircle2, Circle, FolderKanban } from 'lucide-react';
import { cn, formatDate, isDueOverdue, PRIORITY_LABELS, PRIORITY_STYLES } from '@/lib/utils';
import type { Task, TaskStatus } from '@/types';

interface TaskCardProps {
  task: Task;
  onClick: (task: Task) => void;
  onToggleComplete: (task: Task, status: TaskStatus) => void;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent, task: Task) => void;
}

export function TaskCard({ task, onClick, onToggleComplete, draggable, onDragStart }: TaskCardProps) {
  const isCompleted = task.status === 'COMPLETED';
  const overdue = isDueOverdue(task.dueDate, task.status);

  return (
    <div
      draggable={draggable}
      onDragStart={(e) => onDragStart?.(e, task)}
      onClick={() => onClick(task)}
      className={cn(
        'group rounded-lg border border-border/80 bg-card p-3 shadow-sm cursor-pointer transition-all hover:border-primary/40 hover:shadow-md',
        draggable && 'cursor-grab active:cursor-grabbing'
      )}
    >
      <div className="flex items-start gap-2.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleComplete(task, isCompleted ? 'TODO' : 'COMPLETED');
          }}
          aria-label={isCompleted ? `Reopen ${task.title}` : `Complete ${task.title}`}
          className="mt-0.5 shrink-0 text-muted-foreground hover:text-emerald-400 transition-colors"
        >
          {isCompleted ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          ) : (
            <Circle className="h-4 w-4" />
          )}
        </button>

        <div className="min-w-0 flex-1 space-y-2">
          <p className={cn('text-xs font-medium leading-snug', isCompleted && 'line-through text-muted-foreground')}>
            {task.title}
          </p>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                'inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-medium',
                PRIORITY_STYLES[task.priority]
              )}
            >
              {PRIORITY_LABELS[task.priority]}
            </span>

            {task.project && (
              <span className="inline-flex items-center gap-1 rounded bg-muted/60 px-1.5 py-0.5 text-[10px] text-muted-foreground max-w-[140px] truncate">
                <FolderKanban className="h-2.5 w-2.5 shrink-0" />
                {task.project.name}
              </span>
            )}

            {task.dueDate && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 text-[10px]',
                  overdue ? 'text-destructive font-medium' : 'text-muted-foreground'
                )}
              >
                <Calendar className="h-2.5 w-2.5" />
                {formatDate(task.dueDate, 'MMM d')}
              </span>
            )}
          </div>

          {task.tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {task.tags.slice(0, 3).map((tag) => (
                <span key={tag} className="text-[10px] text-muted-foreground/80">
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
