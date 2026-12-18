import * as React from 'react';
import { Card } from '@/components/ui/card';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  hint?: string;
}

export function StatCard({ label, value, icon: Icon, hint }: StatCardProps) {
  return (
    <Card className="p-5 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
          {label}
        </p>
        <p className="mt-2 font-heading text-2xl font-bold text-ink truncate">
          {value}
        </p>
        {hint ? <p className="mt-1 text-xs text-ink-muted">{hint}</p> : null}
      </div>
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mint/70 text-forest">
        <Icon className="h-5 w-5" />
      </div>
    </Card>
  );
}
