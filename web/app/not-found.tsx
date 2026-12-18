import Link from 'next/link';
import { Compass } from 'lucide-react';
import { BrandLogo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-sage/50 px-6 text-center">
      <BrandLogo className="mb-8" />
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white border border-line text-emerald shadow-xs">
        <Compass className="h-8 w-8" />
      </div>
      <p className="mt-6 text-xs font-bold uppercase tracking-widest text-emerald">404 Error</p>
      <h1 className="mt-2 font-heading text-3xl font-bold text-ink">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-ink-muted">
        The page you are looking for does not exist or may have been moved.
      </p>
      <div className="mt-6 flex gap-3">
        <Link href="/"><Button>Go Home</Button></Link>
        <Link href="/waste-categories"><Button variant="outline">Browse Categories</Button></Link>
      </div>
    </div>
  );
}
