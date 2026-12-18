import Link from 'next/link';
import { Lock } from 'lucide-react';
import { BrandLogo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';

export default function UnauthorizedPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-sage/50 px-6 text-center">
      <BrandLogo className="mb-8" />
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 border border-amber-200 text-amber-600">
        <Lock className="h-8 w-8" />
      </div>
      <p className="mt-6 text-xs font-bold uppercase tracking-widest text-amber-600">401 Unauthorized</p>
      <h1 className="mt-2 font-heading text-3xl font-bold text-ink">Sign in required</h1>
      <p className="mt-2 max-w-md text-sm text-ink-muted">
        You need to be signed in with a valid TerraLoop account to view this page.
      </p>
      <div className="mt-6 flex gap-3">
        <Link href="/login"><Button>Sign In</Button></Link>
        <Link href="/"><Button variant="outline">Go Home</Button></Link>
      </div>
    </div>
  );
}
