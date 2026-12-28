import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Pause, Play, Plus, Save, Square, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { formatClock, formatDate, formatDuration } from '@/lib/utils';
import type { Project, Task, WorkSession } from '@/types';

const CATEGORIES = ['Coding', 'Debugging', 'Code Review', 'Testing', 'Architecture', 'UI/UX', 'Docs', 'Backend', 'Security'];

export function WorkSessionsPage() {
  const queryClient = useQueryClient();

  // Timer state using accurate timestamp accumulation
  const [status, setStatus] = useState<'idle' | 'running' | 'paused'>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const startTimeRef = useRef<Date | null>(null);
  const activeSegmentStartRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef<number>(0);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Coding');
  const [projectId, setProjectId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [notes, setNotes] = useState('');

  // Manual entry state
  const [manualTitle, setManualTitle] = useState('');
  const [manualMinutes, setManualMinutes] = useState('45');
  const [manualCategory, setManualCategory] = useState('Coding');
  const [manualProjectId, setManualProjectId] = useState('');

  const [deleting, setDeleting] = useState<WorkSession | null>(null);

  useEffect(() => {
    if (status !== 'running') return;
    const interval = window.setInterval(() => {
      if (activeSegmentStartRef.current !== null) {
        const totalMs = accumulatedMsRef.current + (Date.now() - activeSegmentStartRef.current);
        setElapsedSeconds(Math.floor(totalMs / 1000));
      }
    }, 500);
    return () => window.clearInterval(interval);
  }, [status]);

  const projectsQ = useQuery({
    queryKey: ['projects', 'all'],
    queryFn: () => api.get<{ projects: Project[] }>('/projects'),
  });
  const tasksQ = useQuery({
    queryKey: ['tasks', 'for-sessions'],
    queryFn: () => api.get<{ tasks: Task[] }>('/tasks', { limit: 200 }),
  });
  const sessionsQ = useQuery({
    queryKey: ['work-sessions'],
    queryFn: () =>
      api.get<{ sessions: WorkSession[]; summary: { count: number; totalSeconds: number } }>('/work-sessions'),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['work-sessions'] });
    void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    void queryClient.invalidateQueries({ queryKey: ['projects'] });
    void queryClient.invalidateQueries({ queryKey: ['activity'] });
  };

  const createMut = useMutation({
    mutationFn: (payload: {
      title?: string | null;
      category: string;
      notes?: string | null;
      projectId?: string | null;
      taskId?: string | null;
      startTime: string;
      endTime: string;
      durationSeconds: number;
    }) => api.post('/work-sessions', payload),
    onSuccess: () => {
      toast.success('Work session saved to PostgreSQL');
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to save work session'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.delete(`/work-sessions/${id}`),
    onSuccess: () => {
      toast.success('Work session removed');
      setDeleting(null);
      invalidate();
    },
  });

  const handleStart = () => {
    const now = Date.now();
    startTimeRef.current = new Date(now);
    activeSegmentStartRef.current = now;
    accumulatedMsRef.current = 0;
    setElapsedSeconds(0);
    setStatus('running');
  };

  const handlePause = () => {
    if (activeSegmentStartRef.current !== null) {
      accumulatedMsRef.current += Date.now() - activeSegmentStartRef.current;
      activeSegmentStartRef.current = null;
      setElapsedSeconds(Math.floor(accumulatedMsRef.current / 1000));
    }
    setStatus('paused');
  };

  const handleResume = () => {
    activeSegmentStartRef.current = Date.now();
    setStatus('running');
  };

  const handleStopAndSave = () => {
    let totalMs = accumulatedMsRef.current;
    if (status === 'running' && activeSegmentStartRef.current !== null) {
      totalMs += Date.now() - activeSegmentStartRef.current;
    }
    const finalSeconds = Math.max(1, Math.round(totalMs / 1000));
    const endTime = new Date();
    const startTime = startTimeRef.current ?? new Date(endTime.getTime() - finalSeconds * 1000);

    createMut.mutate(
      {
        title: title.trim() || `${category} session`,
        category,
        notes: notes.trim() || null,
        projectId: projectId || null,
        taskId: taskId || null,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        durationSeconds: finalSeconds,
      },
      {
        onSuccess: () => {
          setStatus('idle');
          setElapsedSeconds(0);
          accumulatedMsRef.current = 0;
          activeSegmentStartRef.current = null;
          startTimeRef.current = null;
          setTitle('');
          setNotes('');
        },
      }
    );
  };

  const handleManualLog = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Number(manualMinutes);
    if (!Number.isFinite(mins) || mins < 1) {
      toast.error('Enter a valid duration in minutes');
      return;
    }
    const endTime = new Date();
    const durationSeconds = Math.round(mins * 60);
    const startTime = new Date(endTime.getTime() - durationSeconds * 1000);
    createMut.mutate(
      {
        title: manualTitle.trim() || `${manualCategory} work log`,
        category: manualCategory,
        projectId: manualProjectId || null,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        durationSeconds,
      },
      {
        onSuccess: () => {
          setManualTitle('');
          setManualMinutes('45');
        },
      }
    );
  };

  const projects = projectsQ.data?.projects ?? [];
  const tasks = tasksQ.data?.tasks ?? [];
  const sessions = sessionsQ.data?.sessions ?? [];
  const totalSeconds = sessionsQ.data?.summary?.totalSeconds ?? 0;

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-border/70 bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground">
        Sessions track self-logged work time inside this application. External VS Code or GitHub telemetry is intentionally disabled unless separately authorized.
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Live Stopwatch */}
        <Card className="lg:col-span-2 border-primary/25">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              Live Work Session Timer
            </CardTitle>
            <CardDescription>Accurate wall-clock elapsed-time tracking with pause and resume</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-col items-center justify-center rounded-xl border border-border/70 bg-background/60 py-8 px-4">
              <span className="font-mono text-5xl sm:text-6xl font-bold tracking-wider tabular-nums">
                {formatClock(elapsedSeconds)}
              </span>
              <span className="mt-2 text-xs uppercase tracking-widest text-muted-foreground">
                {status === 'running' ? '● Recording session' : status === 'paused' ? 'Paused' : 'Ready to start'}
              </span>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                {status === 'idle' && (
                  <Button size="lg" onClick={handleStart}>
                    <Play className="h-4 w-4" />
                    Start Timer
                  </Button>
                )}
                {status === 'running' && (
                  <>
                    <Button size="lg" variant="secondary" onClick={handlePause}>
                      <Pause className="h-4 w-4" />
                      Pause
                    </Button>
                    <Button size="lg" variant="success" onClick={handleStopAndSave} disabled={createMut.isPending}>
                      <Square className="h-4 w-4" />
                      Stop &amp; Save
                    </Button>
                  </>
                )}
                {status === 'paused' && (
                  <>
                    <Button size="lg" onClick={handleResume}>
                      <Play className="h-4 w-4" />
                      Resume
                    </Button>
                    <Button size="lg" variant="success" onClick={handleStopAndSave} disabled={createMut.isPending}>
                      <Save className="h-4 w-4" />
                      Stop &amp; Save
                    </Button>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ws-title">Session Title</Label>
                <Input
                  id="ws-title"
                  placeholder="e.g. Implementing Kanban filters"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ws-category">Category</Label>
                <Select id="ws-category" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ws-project">Project (optional)</Label>
                <Select id="ws-project" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                  <option value="">None</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ws-task">Task (optional)</Label>
                <Select id="ws-task" value={taskId} onChange={(e) => setTaskId(e.target.value)}>
                  <option value="">None</option>
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ws-notes">Work Notes</Label>
              <Textarea
                id="ws-notes"
                rows={2}
                placeholder="What did you ship or learn during this session?"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Manual log card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-primary" />
              Quick Manual Log
            </CardTitle>
            <CardDescription>Record completed coding or review work retroactively</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleManualLog} className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="manual-title">Description</Label>
                <Input
                  id="manual-title"
                  placeholder="e.g. Fixed pagination query"
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="manual-mins">Duration (minutes)</Label>
                <Input
                  id="manual-mins"
                  type="number"
                  min={1}
                  max={720}
                  value={manualMinutes}
                  onChange={(e) => setManualMinutes(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="manual-cat">Category</Label>
                <Select
                  id="manual-cat"
                  value={manualCategory}
                  onChange={(e) => setManualCategory(e.target.value)}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="manual-proj">Project</Label>
                <Select
                  id="manual-proj"
                  value={manualProjectId}
                  onChange={(e) => setManualProjectId(e.target.value)}
                >
                  <option value="">None</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
              <Button type="submit" className="w-full" disabled={createMut.isPending}>
                <Save className="h-4 w-4" />
                Save Log Entry
              </Button>
            </form>

            <div className="mt-5 rounded-lg bg-muted/40 p-3 text-center">
              <p className="text-[11px] text-muted-foreground">Total Logged Time</p>
              <p className="text-xl font-bold font-mono text-primary mt-0.5">{formatDuration(totalSeconds)}</p>
              <p className="text-[10px] text-muted-foreground">{sessions.length} recorded sessions</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* History */}
      <Card>
        <CardHeader>
          <CardTitle>Recorded Work Sessions</CardTitle>
          <CardDescription>Persisted history linked to your projects and tasks</CardDescription>
        </CardHeader>
        <CardContent>
          {sessions.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              No work sessions recorded yet. Start the timer or add a manual log above.
            </p>
          ) : (
            <div className="divide-y divide-border/50">
              {sessions.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{s.title || s.category}</span>
                      <Badge variant="secondary">{s.category}</Badge>
                      {s.project && <Badge variant="outline">{s.project.name}</Badge>}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {formatDate(s.startTime, 'MMM d, yyyy · h:mm a')}
                      {s.task ? ` · Task: ${s.task.title}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono font-semibold text-primary">
                      {formatDuration(s.durationSeconds)}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      aria-label="Delete work session"
                      onClick={() => setDeleting(s)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete work session?"
        description="This will remove the time entry from your analytics totals."
        confirmLabel="Delete Session"
        isLoading={deleteMut.isPending}
        onConfirm={() => deleting && deleteMut.mutate(deleting.id)}
      />
    </div>
  );
}
