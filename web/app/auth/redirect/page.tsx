'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { authClient } from '@/lib/auth-client';
import { getDashboardPathForRole } from '@/lib/auth-redirect';

export default function AuthRedirectPage() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  React.useEffect(() => {
    if (isPending) return;
    if (!session?.user) {
      router.replace('/login');
      return;
    }
    const role = (session.user as { role?: string }).role;
    router.replace(getDashboardPathForRole(role));
  }, [isPending, session, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-sage/50">
      <div className="flex flex-col items-center gap-3 text-ink-muted">
        <Loader2 className="h-7 w-7 animate-spin text-emerald" />
        <p className="text-sm font-medium">Redirecting to your dashboard…</p>
      </div>
    </div>
  );
}
