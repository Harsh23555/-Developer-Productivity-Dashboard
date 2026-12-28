import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Moon, Plug, Save, Sun, Target, Timer, User as UserIcon } from 'lucide-react';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import type { IntegrationStatus, User, UserSettings } from '@/types';

export function SettingsPage() {
  const { user, setUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const queryClient = useQueryClient();

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');

  const [dailyGoal, setDailyGoal] = useState(4);
  const [focusMins, setFocusMins] = useState(25);
  const [shortBreakMins, setShortBreakMins] = useState(5);
  const [longBreakMins, setLongBreakMins] = useState(15);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);

  const settingsQ = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.get<{ settings: UserSettings }>('/settings'),
  });

  const integrationsQ = useQuery({
    queryKey: ['integrations', 'status'],
    queryFn: () => api.get<{ integrations: IntegrationStatus[] }>('/integrations/status'),
  });

  useEffect(() => {
    if (user) {
      setName(user.name);
      setEmail(user.email);
    }
  }, [user]);

  useEffect(() => {
    const s = settingsQ.data?.settings;
    if (s) {
      setDailyGoal(s.dailyProductivityGoal);
      setFocusMins(s.focusDurationMinutes);
      setShortBreakMins(s.shortBreakMinutes);
      setLongBreakMins(s.longBreakMinutes);
      setNotificationsEnabled(s.notificationsEnabled);
      setTheme(s.theme === 'LIGHT' ? 'light' : 'dark');
    }
  }, [settingsQ.data, setTheme]);

  const profileMut = useMutation({
    mutationFn: () => api.put<{ user: User }>('/users/me', { name: name.trim(), email: email.trim() }),
    onSuccess: (data) => {
      setUser(data.user);
      toast.success('Profile updated');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to update profile'),
  });

  const settingsMut = useMutation({
    mutationFn: (overrideTheme?: 'DARK' | 'LIGHT') =>
      api.put<{ settings: UserSettings }>('/settings', {
        theme: overrideTheme ?? (theme === 'light' ? 'LIGHT' : 'DARK'),
        dailyProductivityGoal: dailyGoal,
        focusDurationMinutes: focusMins,
        shortBreakMinutes: shortBreakMins,
        longBreakMinutes: longBreakMins,
        notificationsEnabled,
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(['settings'], data);
      if (user) {
        setUser({ ...user, settings: data.settings });
      }
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
      void queryClient.invalidateQueries({ queryKey: ['activity'] });
      toast.success('Preferences saved');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to save preferences'),
  });

  const handleThemeSelect = (next: 'dark' | 'light') => {
    setTheme(next);
    settingsMut.mutate(next === 'light' ? 'LIGHT' : 'DARK');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Profile */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserIcon className="h-4 w-4 text-primary" />
            Profile Settings
          </CardTitle>
          <CardDescription>Manage your account identity</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              profileMut.mutate();
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="set-name">Full Name</Label>
                <Input id="set-name" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="set-email">Email Address</Label>
                <Input
                  id="set-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>
            <Button type="submit" disabled={profileMut.isPending}>
              <Save className="h-4 w-4" />
              {profileMut.isPending ? 'Saving...' : 'Save Profile'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Appearance & Notifications */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {theme === 'dark' ? <Moon className="h-4 w-4 text-primary" /> : <Sun className="h-4 w-4 text-primary" />}
            Appearance &amp; Notifications
          </CardTitle>
          <CardDescription>Choose your preferred theme and browser notification behavior</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">Theme Mode</p>
              <p className="text-xs text-muted-foreground">Persists across sessions in PostgreSQL</p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant={theme === 'dark' ? 'default' : 'outline'}
                size="sm"
                onClick={() => handleThemeSelect('dark')}
              >
                <Moon className="h-3.5 w-3.5" />
                Dark
              </Button>
              <Button
                type="button"
                variant={theme === 'light' ? 'default' : 'outline'}
                size="sm"
                onClick={() => handleThemeSelect('light')}
              >
                <Sun className="h-3.5 w-3.5" />
                Light
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-border/50 pt-4">
            <div className="flex items-center gap-3">
              <Bell className="h-4 w-4 text-primary shrink-0" />
              <div>
                <p className="text-sm font-medium">Session Completion Notifications</p>
                <p className="text-xs text-muted-foreground">Notify when a Pomodoro sprint or break ends</p>
              </div>
            </div>
            <Switch
              checked={notificationsEnabled}
              onCheckedChange={setNotificationsEnabled}
              aria-label="Toggle notifications"
            />
          </div>
        </CardContent>
      </Card>

      {/* Targets & Timer */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-4 w-4 text-primary" />
            Productivity Target &amp; Focus Timer
          </CardTitle>
          <CardDescription>These settings directly drive your Productivity Score formula and Pomodoro defaults</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="set-goal">Daily Task Goal</Label>
              <Input
                id="set-goal"
                type="number"
                min={1}
                max={30}
                value={dailyGoal}
                onChange={(e) => setDailyGoal(Math.max(1, Number(e.target.value) || 4))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-focus">Focus (min)</Label>
              <Input
                id="set-focus"
                type="number"
                min={5}
                max={120}
                value={focusMins}
                onChange={(e) => setFocusMins(Math.max(5, Number(e.target.value) || 25))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-short">Short Break (min)</Label>
              <Input
                id="set-short"
                type="number"
                min={1}
                max={30}
                value={shortBreakMins}
                onChange={(e) => setShortBreakMins(Math.max(1, Number(e.target.value) || 5))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-long">Long Break (min)</Label>
              <Input
                id="set-long"
                type="number"
                min={5}
                max={60}
                value={longBreakMins}
                onChange={(e) => setLongBreakMins(Math.max(5, Number(e.target.value) || 15))}
              />
            </div>
          </div>
          <Button onClick={() => settingsMut.mutate(undefined)} disabled={settingsMut.isPending}>
            <Timer className="h-4 w-4" />
            {settingsMut.isPending ? 'Saving...' : 'Save Preferences'}
          </Button>
        </CardContent>
      </Card>

      {/* Optional Integrations */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plug className="h-4 w-4 text-primary" />
            Optional Integrations
          </CardTitle>
          <CardDescription>
            External telemetry integrations remain inactive until explicitly configured with authorized tokens
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {(integrationsQ.data?.integrations ?? []).map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/25 p-3.5 text-xs"
            >
              <div>
                <p className="font-semibold text-sm">{item.name}</p>
                <p className="text-muted-foreground mt-0.5">{item.description}</p>
              </div>
              <Badge variant={item.active ? 'success' : 'secondary'}>
                {item.status.replace('_', ' ')}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
