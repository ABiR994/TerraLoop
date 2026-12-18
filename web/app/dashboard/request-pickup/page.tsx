'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, CheckCircle2, Recycle } from 'lucide-react';
import { ImageUpload } from '@/components/dashboard/image-upload';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { apiRequest } from '@/lib/api-client';
import type { CollectionArea, CollectionRequest, WasteCategory } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';

const TIME_SLOTS = [
  '08:00 AM - 11:00 AM',
  '11:00 AM - 02:00 PM',
  '02:00 PM - 05:00 PM',
  '05:00 PM - 08:00 PM',
];

interface SelectedItemState {
  categoryId: string;
  estimatedWeightKg: string;
  description: string;
  imageUrl: string;
}

export default function RequestPickupPage() {
  const router = useRouter();
  const toast = useToast();
  const [step, setStep] = React.useState(1);
  const [categories, setCategories] = React.useState<WasteCategory[]>([]);
  const [areas, setAreas] = React.useState<CollectionArea[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);

  const [selectedMap, setSelectedMap] = React.useState<Record<string, SelectedItemState>>({});
  const [pickupAddress, setPickupAddress] = React.useState('');
  const [areaId, setAreaId] = React.useState('');
  const [preferredPickupDate, setPreferredPickupDate] = React.useState('');
  const [preferredTimeSlot, setPreferredTimeSlot] = React.useState(TIME_SLOTS[0]);
  const [additionalInstructions, setAdditionalInstructions] = React.useState('');

  React.useEffect(() => {
    Promise.all([
      apiRequest<{ data: WasteCategory[] }>('/categories', { auth: false }),
      apiRequest<{ data: CollectionArea[] }>('/areas', { auth: false }),
    ])
      .then(([catRes, areaRes]) => {
        setCategories(catRes.data ?? []);
        setAreas(areaRes.data ?? []);
        if (areaRes.data?.[0]) setAreaId(areaRes.data[0]._id);
      })
      .catch(() => toast.error('Could not load categories or service areas.'))
      .finally(() => setLoading(false));
  }, [toast]);

  const toggleCategory = (catId: string) => {
    setSelectedMap((prev) => {
      const next = { ...prev };
      if (next[catId]) {
        delete next[catId];
      } else {
        next[catId] = {
          categoryId: catId,
          estimatedWeightKg: '5',
          description: '',
          imageUrl: '',
        };
      }
      return next;
    });
  };

  const updateItem = (catId: string, patch: Partial<SelectedItemState>) => {
    setSelectedMap((prev) => ({
      ...prev,
      [catId]: { ...prev[catId], ...patch },
    }));
  };

  const selectedItems = Object.values(selectedMap).map((entry) => {
    const cat = categories.find((c) => c._id === entry.categoryId)!;
    const weight = Number(entry.estimatedWeightKg) || 0;
    return {
      ...entry,
      category: cat,
      weight,
      subtotal: weight * (cat?.pricePerKg ?? 0),
    };
  });

  const estimatedTotal = selectedItems.reduce((sum, item) => sum + item.subtotal, 0);
  const selectedArea = areas.find((a) => a._id === areaId);

  const goNext = () => {
    if (step === 1 && selectedItems.length === 0) {
      toast.error('Select at least one waste category.');
      return;
    }
    if (step === 2) {
      for (const item of selectedItems) {
        if (!Number.isFinite(item.weight) || item.weight <= 0) {
          toast.error(`Enter a valid positive weight for ${item.category?.name}.`);
          return;
        }
      }
    }
    if (step === 3) {
      if (pickupAddress.trim().length < 5) {
        toast.error('Enter a complete pickup address.');
        return;
      }
      if (!areaId) {
        toast.error('Select an active service area.');
        return;
      }
      if (!preferredPickupDate) {
        toast.error('Select a preferred pickup date.');
        return;
      }
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const res = await apiRequest<{ data: CollectionRequest }>('/requests', {
        method: 'POST',
        body: {
          items: selectedItems.map((it) => ({
            categoryId: it.categoryId,
            estimatedWeightKg: it.weight,
            description: it.description,
            imageUrl: it.imageUrl,
          })),
          pickupAddress: pickupAddress.trim(),
          areaId,
          preferredPickupDate,
          preferredTimeSlot,
          additionalInstructions: additionalInstructions.trim(),
        },
      });
      toast.success(`Request ${res.data.requestNumber} submitted successfully!`);
      router.push(`/dashboard/requests/${res.data._id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Card className="max-w-4xl">
        <CardContent className="p-6 space-y-4">
          <Skeleton className="h-8 w-56" />
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-36 w-full" />
            <Skeleton className="h-36 w-full" />
            <Skeleton className="h-36 w-full" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {['1. Categories', '2. Quantities', '3. Pickup Info', '4. Review & Submit'].map(
          (label, idx) => {
            const active = step === idx + 1;
            const done = step > idx + 1;
            return (
              <div
                key={label}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap border ${
                  active
                    ? 'border-forest bg-forest text-white'
                    : done
                      ? 'border-emerald-200 bg-mint/60 text-forest'
                      : 'border-line bg-white text-ink-muted'
                }`}
              >
                {label}
              </div>
            );
          }
        )}
      </div>

      {step === 1 ? (
        <Card>
          <CardHeader>
            <CardTitle>Select Waste Categories</CardTitle>
            <CardDescription>
              Choose one or more active waste categories for this pickup request.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {categories.length === 0 ? (
              <div className="py-10 text-center text-sm text-ink-muted">
                <Recycle className="mx-auto mb-2 h-8 w-8 text-emerald" />
                No active waste categories available right now.
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {categories.map((cat) => {
                  const chosen = Boolean(selectedMap[cat._id]);
                  return (
                    <button
                      key={cat._id}
                      type="button"
                      onClick={() => toggleCategory(cat._id)}
                      className={`text-left overflow-hidden rounded-xl border transition-all cursor-pointer ${
                        chosen
                          ? 'border-emerald ring-2 ring-emerald/25 bg-mint/15'
                          : 'border-line bg-white hover:border-emerald/50'
                      }`}
                    >
                      <div className="aspect-[16/9] bg-sage relative">
                        <img
                          src={cat.imageUrl}
                          alt={cat.name}
                          className="h-full w-full object-cover"
                        />
                        {chosen ? (
                          <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-emerald text-white shadow">
                            <CheckCircle2 className="h-4 w-4" />
                          </span>
                        ) : null}
                      </div>
                      <div className="p-3.5">
                        <p className="font-heading text-sm font-semibold text-ink">
                          {cat.name}
                        </p>
                        <p className="mt-0.5 text-xs font-medium text-forest">
                          {formatCurrency(cat.pricePerKg)} / kg
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {step === 2 ? (
        <Card>
          <CardHeader>
            <CardTitle>Estimated Waste Quantities</CardTitle>
            <CardDescription>
              Estimates help plan pickup &amp; initial fee. Final billing uses actual weight
              recorded by the operator after collection.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {selectedItems.map((item) => (
              <div
                key={item.categoryId}
                className="rounded-xl border border-line bg-sage/35 p-4 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-heading text-sm font-semibold text-ink">
                    {item.category?.name}
                  </h3>
                  <span className="text-xs font-medium text-forest">
                    {formatCurrency(item.category?.pricePerKg ?? 0)} / kg · Est.{' '}
                    {formatCurrency(item.subtotal)}
                  </span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Estimated Weight (kg) *</Label>
                    <Input
                      type="number"
                      min="0.1"
                      step="0.1"
                      value={item.estimatedWeightKg}
                      onChange={(e) =>
                        updateItem(item.categoryId, { estimatedWeightKg: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Optional Description</Label>
                    <Input
                      placeholder="e.g. Clean crushed PET bottles"
                      value={item.description}
                      onChange={(e) =>
                        updateItem(item.categoryId, { description: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Optional Waste Image</Label>
                  <ImageUpload
                    folder="waste"
                    label="Upload waste photo"
                    value={item.imageUrl}
                    onChange={(url) => updateItem(item.categoryId, { imageUrl: url })}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {step === 3 ? (
        <Card>
          <CardHeader>
            <CardTitle>Pickup Information</CardTitle>
            <CardDescription>
              Provide your pickup location and preferred time slot in an active service area.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="pickupAddress">Pickup Address *</Label>
              <Input
                id="pickupAddress"
                placeholder="House 12, Road 7, Block B"
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="area">Active Service Area *</Label>
                <Select
                  id="area"
                  value={areaId}
                  onChange={(e) => setAreaId(e.target.value)}
                >
                  {areas.length === 0 ? (
                    <option value="">No active service areas</option>
                  ) : (
                    areas.map((area) => (
                      <option key={area._id} value={area._id}>
                        {area.name} — {area.city}
                      </option>
                    ))
                  )}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="date">Preferred Pickup Date *</Label>
                <Input
                  id="date"
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={preferredPickupDate}
                  onChange={(e) => setPreferredPickupDate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="slot">Preferred Time Slot *</Label>
              <Select
                id="slot"
                value={preferredTimeSlot}
                onChange={(e) => setPreferredTimeSlot(e.target.value)}
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="instructions">Additional Instructions (Optional)</Label>
              <Textarea
                id="instructions"
                placeholder="Gate code, landmark, or handling notes…"
                value={additionalInstructions}
                onChange={(e) => setAdditionalInstructions(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>
      ) : null}

      {step === 4 ? (
        <Card>
          <CardHeader>
            <CardTitle>Review Request</CardTitle>
            <CardDescription>
              Verify your selected waste categories, estimated quantities, and pickup details
              before submitting.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="divide-y divide-line rounded-xl border border-line">
              {selectedItems.map((item) => (
                <div
                  key={item.categoryId}
                  className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-ink">{item.category?.name}</p>
                    <p className="text-xs text-ink-muted">
                      {item.weight} kg × {formatCurrency(item.category?.pricePerKg ?? 0)}/kg
                    </p>
                  </div>
                  <p className="font-semibold text-ink">{formatCurrency(item.subtotal)}</p>
                </div>
              ))}
              <div className="flex items-center justify-between bg-sage/60 px-4 py-3 text-sm font-bold text-forest">
                <span>Estimated Collection Fee</span>
                <span>{formatCurrency(estimatedTotal)}</span>
              </div>
            </div>

            <div className="grid gap-3 rounded-xl border border-line p-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-ink-muted">Pickup Address</p>
                <p className="font-medium text-ink">{pickupAddress}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-ink-muted">Service Area</p>
                <p className="font-medium text-ink">
                  {selectedArea ? `${selectedArea.name}, ${selectedArea.city}` : '—'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-ink-muted">Preferred Date</p>
                <p className="font-medium text-ink">{preferredPickupDate}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-ink-muted">Time Slot</p>
                <p className="font-medium text-ink">{preferredTimeSlot}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="flex items-center justify-between">
        <Button
          type="button"
          variant="outline"
          onClick={() => setStep((s) => Math.max(1, s - 1))}
          disabled={step === 1 || submitting}
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>

        {step < 4 ? (
          <Button type="button" onClick={goNext}>
            Continue
            <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button type="button" onClick={handleSubmit} loading={submitting}>
            Submit Collection Request
            <CheckCircle2 className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
