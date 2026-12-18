'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Clock } from 'lucide-react';
import { PublicShell } from '@/components/site/public-shell';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { apiRequest } from '@/lib/api-client';
import type { CollectionRequest } from '@/lib/types';

function PaymentSuccessInner() {
  const params = useSearchParams();
  const requestId = params.get('requestId');
  const tranId = params.get('tranId');
  const [verifiedPaid, setVerifiedPaid] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    if (!requestId) {
      setVerifiedPaid(null);
      return;
    }
    apiRequest<{ data: CollectionRequest }>(`/requests/${requestId}`)
      .then((res) => setVerifiedPaid(res.data.paymentStatus === 'PAID'))
      .catch(() => setVerifiedPaid(null));
  }, [requestId]);

  return (
    <Card className="mx-auto max-w-lg p-8 text-center">
      {verifiedPaid === false ? (
        <>
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-600">
            <Clock className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-heading text-2xl font-bold text-ink">
            Payment Verification Pending
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Your payment has not yet been confirmed as PAID by the server. Check your
            request details or retry if the transaction failed.
          </p>
        </>
      ) : (
        <>
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-mint text-emerald">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-heading text-2xl font-bold text-ink">
            Payment Completed
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Your payment was verified server-side with SSLCommerz. Your assigned operator
            can now proceed with waste sorting and recycling.
          </p>
        </>
      )}
      {tranId ? (
        <p className="mt-4 rounded-lg bg-sage px-3 py-2 font-mono text-xs text-ink-muted">
          Transaction ID: {tranId}
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {requestId ? (
          <Link href={`/dashboard/requests/${requestId}`}>
            <Button>View Request Details</Button>
          </Link>
        ) : null}
        <Link href="/dashboard/payments">
          <Button variant="outline">Payment History</Button>
        </Link>
      </div>
    </Card>
  );
}

export default function PaymentSuccessPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <React.Suspense fallback={<Card className="mx-auto max-w-lg p-8 text-center text-sm text-ink-muted">Loading payment result…</Card>}>
          <PaymentSuccessInner />
        </React.Suspense>
      </div>
    </PublicShell>
  );
}
