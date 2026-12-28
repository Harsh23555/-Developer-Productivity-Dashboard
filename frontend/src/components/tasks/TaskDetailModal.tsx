import { Calendar, CheckCircle2, Clock, Edit2, FolderKanban, RotateCcw, Tag, Trash2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn, formatDate, isDueOverdue, PRIORITY_LABELS, PRIORITY_STYLES, STATUS_LABELS, STATUS_STYLES } from '@/lib/utils';
import type { Task, TaskStatus } from '@/types';

interface TaskDetailModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: Task | null;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onStatusChange: (task: Task, status: TaskStatus) => void;
}

export function TaskDetailModal({
  open,
  onOpenChange,
  task,
  onEdit,
  onDelete,
  onStatusChange,
}: TaskDetailModalProps) {
  if (!task) return null;

  const isCompleted = task.status === 'COMPLETED';
  const overdue = isDueOverdue(task.dueDate, task.status);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium', STATUS_STYLES[task.status])}>
              {STATUS_LABELS[task.status]}
            </span>
            <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium', PRIORITY_STYLES[task.priority])}>
              {PRIORITY_LABELS[task.priority]}
            </span>
            {overdue && <Badge variant="destructive">Overdue</Badge>}
          </div>
          <DialogTitle className="text-lg leading-snug">{task.title}</DialogTitle>
          <DialogDescription>Task details and timeline metadata</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {task.description ? (
            <div className="rounded-lg border border-border/60 bg-muted/30 p-3.5 text-sm leading-relaxed whitespace-pre-wrap">
              {task.description}
            </div>
          ) : (
            <p className="text-xs italic text-muted-foreground">No description provided.</p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <div className="flex items-center gap-2 rounded-lg bg-muted/30 p-2.5">
              <FolderKanban className="h-4 w-4 text-primary shrink-0" />
              <div>
                <p className="text-muted-foreground text-[10px]">Project</p>
                <p className="font-medium">{task.project?.name || 'Unassigned'}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-muted/30 p-2.5">
              <Calendar className={cn('h-4 w-4 shrink-0', overdue ? 'text-destructive' : 'text-primary')} />
              <div>
                <p className="text-muted-foreground text-[10px]">Due Date</p>
                <p className={cn('font-medium', overdue && 'text-destructive')}>
                  {task.dueDate ? formatDate(task.dueDate) : 'No due date'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-muted/30 p-2.5">
              <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
              <div>
                <p className="text-muted-foreground text-[10px]">Created</p>
                <p className="font-medium">{formatDate(task.createdAt, 'MMM d, yyyy h:mm a')}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-muted/30 p-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <div>
                <p className="text-muted-foreground text-[10px]">Completed</p>
                <p className="font-medium">
                  {task.completedAt ? formatDate(task.completedAt, 'MMM d, yyyy h:mm a') : 'Not yet'}
                </p>
              </div>
            </div>
          </div>

          {task.tags && task.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <Tag className="h-3.5 w-3.5 text-muted-foreground mr-1" />
              {task.tags.map((tag) => (
                <Badge key={tag} variant="secondary">
                  #{tag}
                </Badge>
              ))}
            </div>
          )}
        </div>

        <DialogFooter className="flex-wrap sm:justify-between gap-2 pt-3 border-t border-border/60">
          <Button
            variant="outline"
            size="sm"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30"
            onClick={() => {
              onOpenChange(false);
              onDelete(task);
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onOpenChange(false);
                onEdit(task);
              }}
            >
              <Edit2 className="h-3.5 w-3.5" />
              Edit
            </Button>
            {isCompleted ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  onStatusChange(task, 'TODO');
                  onOpenChange(false);
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reopen
              </Button>
            ) : (
              <Button
                size="sm"
                variant="success"
                onClick={() => {
                  onStatusChange(task, 'COMPLETED');
                  onOpenChange(false);
                }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Complete
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
