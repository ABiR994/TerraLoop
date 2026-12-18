'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';
import { PublicShell } from '@/components/site/public-shell';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

function PaymentFailureInner() {
  const params = useSearchParams();
  const requestId = params.get('requestId');
  const tranId = params.get('tranId');

  return (
    <Card className="mx-auto max-w-lg p-8 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-red-600">
        <AlertTriangle className="h-7 w-7" />
      </div>
      <h1 className="mt-4 font-heading text-2xl font-bold text-ink">
        Payment Failed
      </h1>
      <p className="mt-2 text-sm text-ink-muted">
        Your collection request has not been marked as paid. You can safely retry payment
        from your request details page.
      </p>
      {tranId ? (
        <p className="mt-4 rounded-lg bg-sage px-3 py-2 font-mono text-xs text-ink-muted">
          Transaction ID: {tranId}
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {requestId ? (
          <Link href={`/dashboard/requests/${requestId}`}>
            <Button>Retry Payment</Button>
          </Link>
        ) : null}
        <Link href="/dashboard/requests">
          <Button variant="outline">My Requests</Button>
        </Link>
      </div>
    </Card>
  );
}

export default function PaymentFailurePage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <React.Suspense fallback={<Card className="mx-auto max-w-lg p-8 text-center text-sm text-ink-muted">Loading…</Card>}>
          <PaymentFailureInner />
        </React.Suspense>
      </div>
    </PublicShell>
  );
}
