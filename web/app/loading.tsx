import { Loader2 } from 'lucide-react';

export default function AppLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-white">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-emerald" />
        <p className="text-sm font-medium text-ink-muted">Loading TerraLoop…</p>
      </div>
    </div>
  );
}
