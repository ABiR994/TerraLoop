'use client';

import * as React from 'react';
import { CheckCircle2, Recycle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ProcessingStatusBadge, RequestStatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/toast';
import { apiRequest } from '@/lib/api-client';
import type { CollectionRequest, RecyclingCenter } from '@/lib/types';

export default function OperatorRecyclingPage() {
  const toast = useToast();
  const [queue, setQueue] = React.useState<CollectionRequest[]>([]);
  const [centers, setCenters] = React.useState<RecyclingCenter[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const [drafts, setDrafts] = React.useState<
    Record<
      string,
      {
        recyclable: string;
        nonRecyclable: string;
        centerId: string;
        notes: string;
      }
    >
  >({});

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [qRes, cRes] = await Promise.all([
        apiRequest<{ data: CollectionRequest[] }>('/recycling/queue'),
        apiRequest<{ data: RecyclingCenter[] }>('/recycling/centers', { auth: false }),
      ]);
      const items = qRes.data ?? [];
      setQueue(items);
      setCenters(cRes.data ?? []);

      const nextDrafts: typeof drafts = {};
      for (const req of items) {
        for (const item of req.items) {
          const key = `${req._id}:${item.categoryId}`;
          const actual = item.actualWeightKg ?? 0;
          nextDrafts[key] = {
            recyclable: String(item.recyclableWeightKg ?? actual),
            nonRecyclable: String(item.nonRecyclableWeightKg ?? 0),
            centerId: item.recyclingCenterId ?? cRes.data?.[0]?._id ?? '',
            notes: item.processingNotes ?? '',
          };
        }
      }
      setDrafts(nextDrafts);
    } catch {
      setQueue([]);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const updateDraft = (
    key: string,
    patch: Partial<{ recyclable: string; nonRecyclable: string; centerId: string; notes: string }>
  ) => {
    setDrafts((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  };

  const saveRecycling = async (req: CollectionRequest) => {
    for (const item of req.items) {
      const d = drafts[`${req._id}:${item.categoryId}`];
      const rec = Number(d?.recyclable ?? 0);
      const nonRec = Number(d?.nonRecyclable ?? 0);
      const actual = Number(item.actualWeightKg ?? 0);
      if (Math.abs(rec + nonRec - actual) > 0.01) {
        toast.error(
          `${item.categoryName}: Recyclable (${rec}) + Non-recyclable (${nonRec}) must equal Actual (${actual} kg).`
        );
        return;
      }
    }

    setBusyId(req._id);
    try {
      await apiRequest('/recycling/records', {
        method: 'POST',
        body: {
          requestId: req._id,
          entries: req.items.map((item) => {
            const d = drafts[`${req._id}:${item.categoryId}`];
            return {
              categoryId: item.categoryId,
              recyclableWeightKg: Number(d?.recyclable ?? 0),
              nonRecyclableWeightKg: Number(d?.nonRecyclable ?? 0),
              recyclingCenterId: d?.centerId || null,
              processingNotes: d?.notes ?? '',
            };
          }),
        },
      });
      toast.success('Recycling sorting records saved.');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save recycling data.');
    } finally {
      setBusyId(null);
    }
  };

  const completeRequest = async (reqId: string) => {
    setBusyId(`complete:${reqId}`);
    try {
      await apiRequest(`/recycling/complete/${reqId}`, { method: 'PATCH' });
      toast.success('Collection request marked as COMPLETED!');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not complete request.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-heading text-2xl font-bold text-ink">
          Waste Sorting &amp; Recycling
        </h2>
        <p className="text-sm text-ink-muted">
          Process PAID requests by recording Recyclable + Non-Recyclable weights equal to
          the actual collected weight.
        </p>
      </div>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-52 w-full" />
          <Skeleton className="h-52 w-full" />
        </div>
      ) : queue.length === 0 ? (
        <EmptyState
          icon={<Recycle className="h-6 w-6" />}
          title="No paid requests awaiting recycling"
          description="Once customers complete verified payment, assigned requests appear here for sorting."
        />
      ) : (
        <div className="space-y-6">
          {queue.map((req) => {
            const allProcessed = req.items.every((i) => i.processingStatus === 'PROCESSED');
            const isCompleted = req.requestStatus === 'COMPLETED';
            return (
              <Card key={req._id}>
                <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <CardTitle>{req.requestNumber}</CardTitle>
                      <RequestStatusBadge status={req.requestStatus} />
                    </div>
                    <CardDescription>
                      Customer: {req.customerName} · {req.areaName}
                    </CardDescription>
                  </div>
                  {!isCompleted && allProcessed ? (
                    <Button
                      variant="emerald"
                      size="sm"
                      onClick={() => completeRequest(req._id)}
                      loading={busyId === `complete:${req._id}`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Mark Request Completed
                    </Button>
                  ) : null}
                </CardHeader>
                <CardContent className="space-y-4">
                  {req.items.map((item) => {
                    const key = `${req._id}:${item.categoryId}`;
                    const d = drafts[key] ?? {
                      recyclable: '0',
                      nonRecyclable: '0',
                      centerId: '',
                      notes: '',
                    };
                    return (
                      <div
                        key={key}
                        className="rounded-xl border border-line bg-sage/30 p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-ink">{item.categoryName}</p>
                            <p className="text-xs text-ink-muted">
                              Actual collected weight: <strong>{item.actualWeightKg ?? 0} kg</strong>
                            </p>
                          </div>
                          <ProcessingStatusBadge status={item.processingStatus ?? 'PENDING'} />
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          <div className="space-y-1">
                            <Label>Recyclable (kg)</Label>
                            <Input
                              type="number"
                              min="0"
                              step="0.1"
                              disabled={isCompleted}
                              value={d.recyclable}
                              onChange={(e) => updateDraft(key, { recyclable: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label>Non-Recyclable (kg)</Label>
                            <Input
                              type="number"
                              min="0"
                              step="0.1"
                              disabled={isCompleted}
                              value={d.nonRecyclable}
                              onChange={(e) => updateDraft(key, { nonRecyclable: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label>Recycling Center</Label>
                            <Select
                              disabled={isCompleted}
                              value={d.centerId}
                              onChange={(e) => updateDraft(key, { centerId: e.target.value })}
                            >
                              <option value="">Optional center</option>
                              {centers.map((c) => (
                                <option key={c._id} value={c._id}>
                                  {c.name}
                                </option>
                              ))}
                            </Select>
                          </div>
                          <div className="space-y-1">
                            <Label>Processing Notes</Label>
                            <Input
                              disabled={isCompleted}
                              placeholder="Optional notes"
                              value={d.notes}
                              onChange={(e) => updateDraft(key, { notes: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {!isCompleted ? (
                    <div className="flex justify-end">
                      <Button
                        onClick={() => saveRecycling(req)}
                        loading={busyId === req._id}
                      >
                        Save Recycling Records
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
