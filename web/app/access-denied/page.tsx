import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { BrandLogo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';

export default function AccessDeniedPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-sage/50 px-6 text-center">
      <BrandLogo className="mb-8" />
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 border border-red-200 text-red-600">
        <ShieldAlert className="h-8 w-8" />
      </div>
      <p className="mt-6 text-xs font-bold uppercase tracking-widest text-red-600">403 Access Denied</p>
      <h1 className="mt-2 font-heading text-3xl font-bold text-ink">Permission denied</h1>
      <p className="mt-2 max-w-md text-sm text-ink-muted">
        Your account role does not have permission to access this portal. Please return to
        your assigned dashboard.
      </p>
      <div className="mt-6 flex gap-3">
        <Link href="/auth/redirect"><Button>My Dashboard</Button></Link>
        <Link href="/"><Button variant="outline">Go Home</Button></Link>
      </div>
    </div>
  );
}
