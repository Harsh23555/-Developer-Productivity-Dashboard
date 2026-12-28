import { Menu, Moon, Sun, Timer } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/context/ThemeContext';

const routeTitles: Record<string, { title: string; subtitle: string }> = {
  '/dashboard': { title: 'Dashboard', subtitle: 'Your live developer productivity command center' },
  '/projects': { title: 'Projects', subtitle: 'Organize initiatives, milestones, and deliverables' },
  '/tasks': { title: 'Tasks', subtitle: 'Manage, filter, sort, and complete development work' },
  '/kanban': { title: 'Kanban Board', subtitle: 'Visual workflow across To Do, In Progress, Completed, and Cancelled' },
  '/calendar': { title: 'Calendar', subtitle: 'Schedule view of task due dates and project deadlines' },
  '/analytics': { title: 'Productivity Analytics', subtitle: 'Deep insights calculated from real database activity' },
  '/work-sessions': { title: 'Work Sessions', subtitle: 'Time tracking, live stopwatch, and manual work logs' },
  '/focus': { title: 'Focus Mode', subtitle: 'Distraction-free Pomodoro timer with persisted history' },
  '/activity': { title: 'Activity Log', subtitle: 'Chronological audit trail of your workspace actions' },
  '/settings': { title: 'Settings', subtitle: 'Profile, theme, productivity goals, and timer preferences' },
};

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export function Header({ onOpenMobileMenu }: HeaderProps) {
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();

  const meta = location.pathname.startsWith('/projects/')
    ? { title: 'Project Details', subtitle: 'Tasks, progress, and logged sessions' }
    : routeTitles[location.pathname] ?? { title: 'Developer Productivity Dashboard', subtitle: '' };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-border/70 bg-background/80 backdrop-blur-md px-4 sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden shrink-0"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </Button>
        <div className="min-w-0">
          <h1 className="truncate text-base sm:text-lg font-semibold tracking-tight">{meta.title}</h1>
          {meta.subtitle && (
            <p className="hidden sm:block truncate text-xs text-muted-foreground">{meta.subtitle}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <Button variant="outline" size="sm" asChild className="hidden sm:inline-flex">
          <Link to="/focus">
            <Timer className="h-4 w-4 text-primary" />
            <span>Focus</span>
          </Link>
        </Button>
        <Button
          variant="outline"
          size="icon"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
      </div>
    </header>
  );
}
