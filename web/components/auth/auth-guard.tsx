'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';
import type { UserRole } from '@/lib/types';
import { Loader2 } from 'lucide-react';

interface AuthGuardProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export function AuthGuard({ allowedRoles, children }: AuthGuardProps) {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  const userRole = (session?.user as { role?: UserRole } | undefined)?.role;

  React.useEffect(() => {
    if (isPending) return;
    if (!session?.user) {
      router.replace('/login');
      return;
    }
    if (!userRole || !allowedRoles.includes(userRole)) {
      router.replace('/access-denied');
    }
  }, [isPending, session, userRole, allowedRoles, router]);

  if (isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-sage/50">
        <div className="flex flex-col items-center gap-3 text-ink-muted">
          <Loader2 className="h-7 w-7 animate-spin text-emerald" />
          <p className="text-sm font-medium">Verifying your session…</p>
        </div>
      </div>
    );
  }

  if (!session?.user || !userRole || !allowedRoles.includes(userRole)) {
    return null;
  }

  return <>{children}</>;
}
