'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CalendarCheck, Scale } from 'lucide-react';
import { ImageUpload } from '@/components/dashboard/image-upload';
import { RequestTimeline } from '@/components/dashboard/request-timeline';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { PaymentStatusBadge, RequestStatusBadge } from '@/components/ui/status-badge';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { apiRequest } from '@/lib/api-client';
import type { CollectionRequest } from '@/lib/types';
import { formatCurrency, formatDate } from '@/lib/utils';

const TIME_SLOTS = [
  '08:00 AM - 11:00 AM',
  '11:00 AM - 02:00 PM',
  '02:00 PM - 05:00 PM',
  '05:00 PM - 08:00 PM',
];

export default function OperatorRequestManagePage() {
  const params = useParams<{ id: string }>();
  const toast = useToast();
  const [req, setReq] = React.useState<CollectionRequest | null>(null);
  const [loading, setLoading] = React.useState(true);

  const [confirmedDate, setConfirmedDate] = React.useState('');
  const [confirmedSlot, setConfirmedSlot] = React.useState(TIME_SLOTS[0]);
  const [scheduling, setScheduling] = React.useState(false);

  const [weights, setWeights] = React.useState<Record<string, string>>({});
  const [proofUrl, setProofUrl] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [collecting, setCollecting] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      const res = await apiRequest<{ data: CollectionRequest }>(`/requests/${params.id}`);
      const r = res.data;
      setReq(r);
      setConfirmedDate(
        (r.confirmedPickupDate ?? r.preferredPickupDate)?.slice(0, 10) || ''
      );
      setConfirmedSlot(r.confirmedTimeSlot || r.preferredTimeSlot || TIME_SLOTS[0]);
      setProofUrl(r.collectionProofUrl ?? '');
      setNotes(r.collectionNotes ?? '');
      const initialWeights: Record<string, string> = {};
      for (const item of r.items) {
        initialWeights[item.categoryId] = String(
          item.actualWeightKg ?? item.estimatedWeightKg
        );
      }
      setWeights(initialWeights);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load request.');
    } finally {
      setLoading(false);
    }
  }, [params.id, toast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!req) return;
    setScheduling(true);
    try {
      await apiRequest(`/requests/${req._id}/schedule`, {
        method: 'PATCH',
        body: {
          confirmedPickupDate: confirmedDate,
          confirmedTimeSlot: confirmedSlot,
        },
      });
      toast.success('Pickup schedule confirmed.');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to schedule pickup.');
    } finally {
      setScheduling(false);
    }
  };

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!req) return;
    setCollecting(true);
    try {
      await apiRequest(`/requests/${req._id}/collect`, {
        method: 'PATCH',
        body: {
          items: req.items.map((item) => ({
            categoryId: item.categoryId,
            actualWeightKg: Number(weights[item.categoryId]),
          })),
          collectionProofUrl: proofUrl || null,
          collectionNotes: notes,
          confirmFinalFee: true,
        },
      });
      toast.success('Actual weights recorded and final fee calculated!');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to record collection.');
    } finally {
      setCollecting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!req) {
    return <Card className="p-6 text-sm text-ink-muted">Assigned request not found.</Card>;
  }

  const canSchedule = ['APPROVED', 'SCHEDULED'].includes(req.requestStatus);
  const canCollect = ['SCHEDULED', 'COLLECTED'].includes(req.requestStatus);

  const previewFee = req.items.reduce((sum, item) => {
    const w = Number(weights[item.categoryId]) || 0;
    return sum + w * item.unitPricePerKg;
  }, 0);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/operator/requests"
          className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-forest"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Assigned Requests
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-2.5">
          <h2 className="font-heading text-2xl font-bold text-ink">{req.requestNumber}</h2>
          <RequestStatusBadge status={req.requestStatus} />
          <PaymentStatusBadge status={req.paymentStatus} />
        </div>
      </div>

      <Card>
        <CardContent className="pt-6">
          <RequestTimeline status={req.requestStatus} />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Customer &amp; Pickup Information</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 text-sm">
            <div><p className="text-xs text-ink-muted">Customer</p><p className="font-semibold">{req.customerName}</p><p className="text-xs text-ink-muted">{req.customerEmail}</p></div>
            <div><p className="text-xs text-ink-muted">Phone</p><p className="font-medium">{req.customerPhone || '—'}</p></div>
            <div><p className="text-xs text-ink-muted">Pickup Address</p><p className="font-medium">{req.pickupAddress}</p><p className="text-xs text-ink-muted">{req.areaName}, {req.city}</p></div>
            <div><p className="text-xs text-ink-muted">Preferred Pickup</p><p className="font-medium">{formatDate(req.preferredPickupDate)} · {req.preferredTimeSlot}</p></div>
            {req.additionalInstructions ? (
              <div className="sm:col-span-2 rounded-lg bg-sage/60 p-3">
                <p className="text-xs text-ink-muted">Customer Instructions</p>
                <p className="mt-0.5 text-ink">{req.additionalInstructions}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Fee Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-muted">Estimated Fee</span>
              <span>{formatCurrency(req.estimatedFee)}</span>
            </div>
            <div className="flex justify-between font-bold text-forest">
              <span>Final Fee (Backend)</span>
              <span>{req.finalFee != null ? formatCurrency(req.finalFee) : 'Not recorded'}</span>
            </div>
            {req.requestStatus === 'PAID' ? (
              <Link href="/operator/recycling" className="block pt-3">
                <Button variant="emerald" size="sm" className="w-full">
                  Proceed to Waste Recycling
                </Button>
              </Link>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {canSchedule ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarCheck className="h-5 w-5 text-emerald" />
              Confirm Pickup Schedule
            </CardTitle>
            <CardDescription>
              Confirming the pickup schedule changes the status to SCHEDULED and notifies the customer.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSchedule} className="grid gap-4 sm:grid-cols-3 items-end">
              <div className="space-y-1.5">
                <Label>Confirmed Pickup Date *</Label>
                <Input
                  type="date"
                  required
                  min={new Date().toISOString().slice(0, 10)}
                  value={confirmedDate}
                  onChange={(e) => setConfirmedDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Confirmed Time Slot *</Label>
                <Select value={confirmedSlot} onChange={(e) => setConfirmedSlot(e.target.value)}>
                  {TIME_SLOTS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </Select>
              </div>
              <Button type="submit" loading={scheduling}>Save Schedule</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {canCollect ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Scale className="h-5 w-5 text-emerald" />
              Record Actual Waste Collection
            </CardTitle>
            <CardDescription>
              Unit prices are locked. The backend calculates Final Fee = Σ(Actual Weight × Saved Price/kg)
              and moves the request to AWAITING_PAYMENT.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCollect} className="space-y-5">
              <div className="space-y-3">
                {req.items.map((item) => (
                  <div
                    key={item.categoryId}
                    className="grid gap-3 rounded-xl border border-line bg-sage/35 p-4 sm:grid-cols-3 sm:items-center"
                  >
                    <div>
                      <p className="font-semibold text-ink">{item.categoryName}</p>
                      <p className="text-xs text-ink-muted">
                        Est. {item.estimatedWeightKg} kg · Locked rate {formatCurrency(item.unitPricePerKg)}/kg
                      </p>
                    </div>
                    <div className="space-y-1">
                      <Label>Actual Weight (kg) *</Label>
                      <Input
                        type="number"
                        step="0.1"
                        min="0.1"
                        required
                        value={weights[item.categoryId] ?? ''}
                        onChange={(e) =>
                          setWeights((prev) => ({
                            ...prev,
                            [item.categoryId]: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="text-sm sm:text-right">
                      <p className="text-xs text-ink-muted">Line Subtotal</p>
                      <p className="font-semibold text-forest">
                        {formatCurrency((Number(weights[item.categoryId]) || 0) * item.unitPricePerKg)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <Label>Collection Proof Image (Optional)</Label>
                <ImageUpload
                  folder="proofs"
                  label="Upload proof photo"
                  value={proofUrl}
                  onChange={setProofUrl}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Collection Notes (Optional)</Label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Condition notes, scale verification remarks…"
                />
              </div>

              <div className="flex flex-col gap-3 rounded-xl border border-emerald/25 bg-mint/30 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-medium text-forest">Calculated Final Fee Preview</p>
                  <p className="font-heading text-xl font-bold text-forest">
                    {formatCurrency(previewFee)}
                  </p>
                </div>
                <Button type="submit" variant="emerald" loading={collecting}>
                  Save Actual Weights &amp; Confirm Final Fee
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
