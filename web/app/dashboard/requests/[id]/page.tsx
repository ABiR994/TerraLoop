'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CreditCard, Recycle, XCircle } from 'lucide-react';
import { RequestTimeline } from '@/components/dashboard/request-timeline';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import {
  PaymentStatusBadge,
  ProcessingStatusBadge,
  RequestStatusBadge,
} from '@/components/ui/status-badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import { apiRequest } from '@/lib/api-client';
import type { CollectionRequest, PaymentRecord, RecyclingRecord } from '@/lib/types';
import { formatCurrency, formatDate, formatDateTime } from '@/lib/utils';

type DetailedRequest = CollectionRequest & {
  payments: PaymentRecord[];
  recyclingRecords: RecyclingRecord[];
};

export default function CustomerRequestDetailsPage() {
  const params = useParams<{ id: string }>();
  const toast = useToast();
  const [req, setReq] = React.useState<DetailedRequest | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const [cancelling, setCancelling] = React.useState(false);
  const [paying, setPaying] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      const res = await apiRequest<{ data: DetailedRequest }>(`/requests/${params.id}`);
      setReq(res.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load request.');
    } finally {
      setLoading(false);
    }
  }, [params.id, toast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleCancel = async () => {
    if (!req) return;
    setCancelling(true);
    try {
      await apiRequest(`/requests/${req._id}/cancel`, { method: 'PATCH' });
      toast.success('Request cancelled.');
      setCancelOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Cannot cancel request.');
    } finally {
      setCancelling(false);
    }
  };

  const handlePayNow = async () => {
    if (!req) return;
    setPaying(true);
    try {
      const res = await apiRequest<{ gatewayUrl: string }>('/payments/init', {
        method: 'POST',
        body: { requestId: req._id },
      });
      if (res.gatewayUrl) {
        window.location.href = res.gatewayUrl;
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to initialize payment.');
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!req) {
    return (
      <Card className="p-6">
        <p className="text-sm text-ink-muted">Collection request not found.</p>
        <Link href="/dashboard/requests" className="mt-3 inline-block text-sm text-forest underline">
          Back to My Requests
        </Link>
      </Card>
    );
  }

  const canCancel = ['REQUESTED', 'APPROVED', 'SCHEDULED'].includes(req.requestStatus);
  const canPay =
    req.requestStatus === 'AWAITING_PAYMENT' && req.paymentStatus !== 'PAID';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/dashboard/requests"
            className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-forest"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to My Requests
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h2 className="font-heading text-2xl font-bold text-ink">
              {req.requestNumber}
            </h2>
            <RequestStatusBadge status={req.requestStatus} />
            <PaymentStatusBadge status={req.paymentStatus} />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {canPay ? (
            <Button variant="emerald" onClick={handlePayNow} loading={paying}>
              <CreditCard className="h-4 w-4" />
              Pay Now ({formatCurrency(req.finalFee ?? 0)})
            </Button>
          ) : null}
          {canCancel ? (
            <Button
              variant="outline"
              className="text-red-600 border-red-200 hover:bg-red-50"
              onClick={() => setCancelOpen(true)}
            >
              <XCircle className="h-4 w-4" />
              Cancel Request
            </Button>
          ) : null}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Collection Progress</CardTitle>
        </CardHeader>
        <CardContent>
          <RequestTimeline status={req.requestStatus} />
          {req.rejectionReason ? (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <strong>Rejection Reason:</strong> {req.rejectionReason}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Waste Items &amp; Weights</CardTitle>
            <CardDescription>
              Saved unit prices ensure transparent fee calculation.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead>Unit Price</TableHead>
                  <TableHead>Est. Weight</TableHead>
                  <TableHead>Actual Weight</TableHead>
                  <TableHead>Sorting</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {req.items.map((item) => (
                  <TableRow key={item.categoryId}>
                    <TableCell>
                      <p className="font-medium text-ink">{item.categoryName}</p>
                      {item.description ? (
                        <p className="text-xs text-ink-muted">{item.description}</p>
                      ) : null}
                    </TableCell>
                    <TableCell>{formatCurrency(item.unitPricePerKg)}/kg</TableCell>
                    <TableCell>{item.estimatedWeightKg} kg</TableCell>
                    <TableCell>
                      {item.actualWeightKg !== undefined ? `${item.actualWeightKg} kg` : '—'}
                    </TableCell>
                    <TableCell>
                      <ProcessingStatusBadge status={item.processingStatus ?? 'PENDING'} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pickup &amp; Fee Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <p className="text-xs text-ink-muted">Pickup Address</p>
              <p className="font-medium text-ink">{req.pickupAddress}</p>
              <p className="text-xs text-ink-muted">
                {req.areaName}, {req.city}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">Scheduled Pickup</p>
              <p className="font-medium text-ink">
                {req.confirmedPickupDate
                  ? `${formatDate(req.confirmedPickupDate)} (${req.confirmedTimeSlot})`
                  : `${formatDate(req.preferredPickupDate)} (${req.preferredTimeSlot}) · Preferred`}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">Assigned Operator</p>
              <p className="font-medium text-ink">
                {req.assignedOperatorName ?? 'Not assigned yet'}
              </p>
            </div>
            <div className="border-t border-line pt-3 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-ink-muted">Estimated Fee</span>
                <span className="font-medium">{formatCurrency(req.estimatedFee)}</span>
              </div>
              <div className="flex justify-between font-bold text-forest">
                <span>Final Fee</span>
                <span>{req.finalFee != null ? formatCurrency(req.finalFee) : 'Pending'}</span>
              </div>
            </div>
            {req.collectionNotes ? (
              <div className="border-t border-line pt-3">
                <p className="text-xs text-ink-muted">Collection Notes</p>
                <p className="text-ink">{req.collectionNotes}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {req.recyclingRecords?.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Recycle className="h-5 w-5 text-emerald" />
              Recycling Summary
            </CardTitle>
            <CardDescription>
              Verified breakdown of recyclable vs non-recyclable waste processed.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead>Actual</TableHead>
                  <TableHead>Recyclable</TableHead>
                  <TableHead>Non-Recyclable</TableHead>
                  <TableHead>Center</TableHead>
                  <TableHead>Processed</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {req.recyclingRecords.map((rec) => (
                  <TableRow key={rec._id}>
                    <TableCell className="font-medium">{rec.categoryName}</TableCell>
                    <TableCell>{rec.actualWeightKg} kg</TableCell>
                    <TableCell className="font-semibold text-emerald">
                      {rec.recyclableWeightKg} kg
                    </TableCell>
                    <TableCell className="text-ink-muted">
                      {rec.nonRecyclableWeightKg} kg
                    </TableCell>
                    <TableCell>{rec.recyclingCenterName ?? '—'}</TableCell>
                    <TableCell className="text-xs text-ink-muted">
                      {formatDateTime(rec.processedAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}

      <ConfirmDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={handleCancel}
        title="Cancel this collection request?"
        description="This action cannot be undone. You can submit a new pickup request anytime."
        confirmLabel="Yes, Cancel Request"
        destructive
        loading={cancelling}
      />
    </div>
  );
}
