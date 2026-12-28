import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6 text-center">
      <div className="max-w-md rounded-2xl border border-border bg-card p-10 shadow-xl space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-primary">
          <Compass className="h-7 w-7" />
        </div>
        <h1 className="text-4xl font-bold font-mono tracking-tight">404</h1>
        <p className="text-base font-semibold">Page not found</p>
        <p className="text-xs text-muted-foreground">
          The route you tried to open does not exist or has been moved.
        </p>
        <Button asChild className="mt-2">
          <Link to="/dashboard">
            <ArrowLeft className="h-4 w-4" />
            Return to Dashboard
          </Link>
        </Button>
      </div>
    </div>
  );
}
