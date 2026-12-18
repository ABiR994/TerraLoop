'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { XCircle } from 'lucide-react';
import { PublicShell } from '@/components/site/public-shell';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

function PaymentCancelInner() {
  const params = useSearchParams();
  const requestId = params.get('requestId');

  return (
    <Card className="mx-auto max-w-lg p-8 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-600">
        <XCircle className="h-7 w-7" />
      </div>
      <h1 className="mt-4 font-heading text-2xl font-bold text-ink">
        Payment Cancelled
      </h1>
      <p className="mt-2 text-sm text-ink-muted">
        You cancelled the payment checkout. Your request remains unpaid and you can retry
        whenever you are ready.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {requestId ? (
          <Link href={`/dashboard/requests/${requestId}`}>
            <Button>Return &amp; Pay Later</Button>
          </Link>
        ) : null}
        <Link href="/dashboard">
          <Button variant="outline">Back to Dashboard</Button>
        </Link>
      </div>
    </Card>
  );
}

export default function PaymentCancelPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <React.Suspense fallback={<Card className="mx-auto max-w-lg p-8 text-center text-sm text-ink-muted">Loading…</Card>}>
          <PaymentCancelInner />
        </React.Suspense>
      </div>
    </PublicShell>
  );
}
