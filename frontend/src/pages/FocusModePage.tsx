import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { cn, formatClock, formatDate, formatDuration } from '@/lib/utils';
import type { FocusSession, FocusSessionType, Project, Task } from '@/types';

export function FocusModePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [mode, setMode] = useState<FocusSessionType>('FOCUS');
  const [focusMins, setFocusMins] = useState(user?.settings?.focusDurationMinutes ?? 25);
  const [shortBreakMins, setShortBreakMins] = useState(user?.settings?.shortBreakMinutes ?? 5);
  const [longBreakMins, setLongBreakMins] = useState(user?.settings?.longBreakMinutes ?? 15);

  const getDurationForMode = useCallback(
    (m: FocusSessionType) => {
      if (m === 'FOCUS') return focusMins * 60;
      if (m === 'SHORT_BREAK') return shortBreakMins * 60;
      return longBreakMins * 60;
    },
    [focusMins, shortBreakMins, longBreakMins]
  );

  const [secondsLeft, setSecondsLeft] = useState(focusMins * 60);
  const [running, setRunning] = useState(false);
  const [projectId, setProjectId] = useState('');
  const [taskId, setTaskId] = useState('');
  const completedGuardRef = useRef(false);

  const projectsQ = useQuery({
    queryKey: ['projects', 'all'],
    queryFn: () => api.get<{ projects: Project[] }>('/projects'),
  });
  const tasksQ = useQuery({
    queryKey: ['tasks', 'for-focus'],
    queryFn: () => api.get<{ tasks: Task[] }>('/tasks', { limit: 200 }),
  });
  const historyQ = useQuery({
    queryKey: ['focus-sessions'],
    queryFn: () =>
      api.get<{
        sessions: FocusSession[];
        summary: { totalSessions: number; completedFocusCount: number; totalFocusSeconds: number };
      }>('/focus-sessions'),
  });

  const saveSessionMut = useMutation({
    mutationFn: (payload: {
      projectId?: string | null;
      taskId?: string | null;
      sessionType: FocusSessionType;
      focusDurationSeconds: number;
      completed: boolean;
    }) => api.post('/focus-sessions', payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['focus-sessions'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
      void queryClient.invalidateQueries({ queryKey: ['activity'] });
    },
  });

  const notifyCompletion = useCallback(
    (completedMode: FocusSessionType) => {
      const label =
        completedMode === 'FOCUS'
          ? 'Focus session complete! Take a short break.'
          : 'Break complete! Ready for another focus block.';
      toast.success(label);

      if (
        user?.settings?.notificationsEnabled !== false &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        new Notification('Developer Productivity Dashboard', { body: label });
      }
    },
    [user?.settings?.notificationsEnabled]
  );

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (!completedGuardRef.current) {
            completedGuardRef.current = true;
            const totalDuration = getDurationForMode(mode);
            saveSessionMut.mutate({
              projectId: projectId || null,
              taskId: taskId || null,
              sessionType: mode,
              focusDurationSeconds: totalDuration,
              completed: true,
            });
            notifyCompletion(mode);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode, projectId, taskId, getDurationForMode, notifyCompletion, saveSessionMut]);

  const switchMode = (nextMode: FocusSessionType) => {
    setRunning(false);
    completedGuardRef.current = false;
    setMode(nextMode);
    setSecondsLeft(
      nextMode === 'FOCUS' ? focusMins * 60 : nextMode === 'SHORT_BREAK' ? shortBreakMins * 60 : longBreakMins * 60
    );
  };

  const handleReset = () => {
    setRunning(false);
    completedGuardRef.current = false;
    setSecondsLeft(getDurationForMode(mode));
  };

  const handleStart = () => {
    if (secondsLeft === 0) {
      setSecondsLeft(getDurationForMode(mode));
      completedGuardRef.current = false;
    }
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      void Notification.requestPermission().catch(() => {});
    }
    setRunning(true);
  };

  const totalForMode = Math.max(1, getDurationForMode(mode));
  const progress = Math.min(100, Math.round(((totalForMode - secondsLeft) / totalForMode) * 100));

  const sessions = historyQ.data?.sessions ?? [];
  const summary = historyQ.data?.summary;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2 border-primary/25">
          <CardHeader className="text-center pb-2">
            <CardTitle className="flex items-center justify-center gap-2 text-lg">
              <Timer className="h-5 w-5 text-primary" />
              Pomodoro Focus Mode
            </CardTitle>
            <CardDescription>Stay focused in timed sprints and automatically persist completed blocks</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Mode Switcher */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {(
                [
                  { id: 'FOCUS', label: `Focus (${focusMins}m)` },
                  { id: 'SHORT_BREAK', label: `Short Break (${shortBreakMins}m)` },
                  { id: 'LONG_BREAK', label: `Long Break (${longBreakMins}m)` },
                ] as const
              ).map((m) => (
                <Button
                  key={m.id}
                  size="sm"
                  variant={mode === m.id ? 'default' : 'outline'}
                  onClick={() => switchMode(m.id)}
                >
                  {m.label}
                </Button>
              ))}
            </div>

            {/* Circular Timer */}
            <div className="flex flex-col items-center justify-center py-4">
              <div className="relative flex h-56 w-56 items-center justify-center">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 200 200">
                  <circle
                    cx="100"
                    cy="100"
                    r="88"
                    stroke="hsl(var(--secondary))"
                    strokeWidth="10"
                    fill="none"
                  />
                  <circle
                    cx="100"
                    cy="100"
                    r="88"
                    stroke={mode === 'FOCUS' ? '#6366f1' : '#10b981'}
                    strokeWidth="10"
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 88}
                    strokeDashoffset={2 * Math.PI * 88 * (1 - progress / 100)}
                    className="transition-all duration-500"
                  />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="font-mono text-5xl font-bold tabular-nums" data-testid="focus-clock">
                    {formatClock(secondsLeft)}
                  </span>
                  <span className="mt-1 text-[11px] uppercase tracking-widest text-muted-foreground">
                    {mode.replace('_', ' ')}
                  </span>
                </div>
              </div>

              <div className="mt-6 flex items-center gap-3">
                {running ? (
                  <Button size="lg" variant="secondary" onClick={() => setRunning(false)}>
                    <Pause className="h-4 w-4" />
                    Pause
                  </Button>
                ) : (
                  <Button size="lg" onClick={handleStart}>
                    <Play className="h-4 w-4" />
                    {secondsLeft < totalForMode && secondsLeft > 0 ? 'Resume' : 'Start Focus'}
                  </Button>
                )}
                <Button size="lg" variant="outline" onClick={handleReset} aria-label="Reset timer">
                  <RotateCcw className="h-4 w-4" />
                  Reset
                </Button>
              </div>
            </div>

            {/* Project / Task links */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-2 border-t border-border/50">
              <div className="space-y-1.5">
                <Label htmlFor="focus-project">Associate Project</Label>
                <Select id="focus-project" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                  <option value="">None</option>
                  {(projectsQ.data?.projects ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="focus-task">Associate Task</Label>
                <Select id="focus-task" value={taskId} onChange={(e) => setTaskId(e.target.value)}>
                  <option value="">None</option>
                  {(tasksQ.data?.tasks ?? []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Custom durations & stats */}
        <div className="space-y-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Customize Durations</CardTitle>
              <CardDescription>Adjust sprint lengths for this session</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="cfg-focus">Focus (minutes)</Label>
                <Input
                  id="cfg-focus"
                  type="number"
                  min={1}
                  max={120}
                  value={focusMins}
                  disabled={running}
                  onChange={(e) => {
                    const v = Math.max(1, Math.min(120, Number(e.target.value) || 25));
                    setFocusMins(v);
                    if (mode === 'FOCUS') setSecondsLeft(v * 60);
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="cfg-short">Short Break (minutes)</Label>
                <Input
                  id="cfg-short"
                  type="number"
                  min={1}
                  max={30}
                  value={shortBreakMins}
                  disabled={running}
                  onChange={(e) => {
                    const v = Math.max(1, Math.min(30, Number(e.target.value) || 5));
                    setShortBreakMins(v);
                    if (mode === 'SHORT_BREAK') setSecondsLeft(v * 60);
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="cfg-long">Long Break (minutes)</Label>
                <Input
                  id="cfg-long"
                  type="number"
                  min={1}
                  max={60}
                  value={longBreakMins}
                  disabled={running}
                  onChange={(e) => {
                    const v = Math.max(1, Math.min(60, Number(e.target.value) || 15));
                    setLongBreakMins(v);
                    if (mode === 'LONG_BREAK') setSecondsLeft(v * 60);
                  }}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Focus Stats</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-center">
              <div className="rounded-lg bg-muted/40 p-3">
                <p className="text-xl font-bold font-mono text-primary">{summary?.completedFocusCount ?? 0}</p>
                <p className="text-[11px] text-muted-foreground">Completed</p>
              </div>
              <div className="rounded-lg bg-muted/40 p-3">
                <p className="text-xl font-bold font-mono text-emerald-400">
                  {Math.round((summary?.totalFocusSeconds ?? 0) / 60)}m
                </p>
                <p className="text-[11px] text-muted-foreground">Total Focus</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* History */}
      <Card>
        <CardHeader>
          <CardTitle>Focus Session History</CardTitle>
          <CardDescription>Completed Pomodoro sprints saved in PostgreSQL</CardDescription>
        </CardHeader>
        <CardContent>
          {sessions.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No completed focus sessions yet. Finish your first Pomodoro above!
            </p>
          ) : (
            <div className="divide-y divide-border/50">
              {sessions.slice(0, 15).map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className={cn('h-4 w-4', s.sessionType === 'FOCUS' ? 'text-primary' : 'text-emerald-400')} />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{s.sessionType.replace('_', ' ')}</span>
                        {s.project && <Badge variant="outline">{s.project.name}</Badge>}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {formatDate(s.createdAt, 'MMM d, yyyy · h:mm a')}
                        {s.task ? ` · ${s.task.title}` : ''}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono font-semibold">{formatDuration(s.focusDurationSeconds)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
