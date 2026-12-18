'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Recycle, Truck } from 'lucide-react';
import { PublicShell } from '@/components/site/public-shell';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { authClient } from '@/lib/auth-client';
import type { WasteCategory } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';

export default function ServicesPage() {
  const { data: session } = authClient.useSession();
  const [categories, setCategories] = React.useState<WasteCategory[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    fetch('/api/v1/categories')
      .then((res) => (res.ok ? res.json() : { data: [] }))
      .then((json: { data?: WasteCategory[] }) => {
        setCategories(Array.isArray(json.data) ? json.data : []);
      })
      .catch(() => setCategories([]))
      .finally(() => setLoading(false));
  }, []);

  const pickupHref = session?.user ? '/dashboard/request-pickup' : '/register';

  return (
    <PublicShell>
      <section className="bg-sage/60 border-b border-line">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald">
            Our Services
          </p>
          <h1 className="mt-2 font-heading text-4xl font-bold tracking-tight text-ink">
            Waste collection services tailored to every stream
          </h1>
          <p className="mt-3 max-w-2xl text-base text-ink-muted">
            All services below are powered directly by TerraLoop&apos;s active waste
            categories managed in the Admin dashboard.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Card key={i} className="overflow-hidden">
                <Skeleton className="h-48 w-full rounded-none" />
                <div className="space-y-2 p-5">
                  <Skeleton className="h-5 w-1/2" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-9 w-full mt-4" />
                </div>
              </Card>
            ))}
          </div>
        ) : categories.length === 0 ? (
          <EmptyState
            icon={<Recycle className="h-6 w-6" />}
            title="No active collection services yet"
            description="When administrators publish active waste categories, they automatically appear as collection services here."
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => (
              <Card key={cat._id} className="flex flex-col overflow-hidden">
                <div className="aspect-[16/10] w-full overflow-hidden bg-sage">
                  <img
                    src={cat.imageUrl}
                    alt={cat.name}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-heading text-lg font-semibold text-ink">
                      {cat.name} Collection
                    </h2>
                    <span className="rounded-full bg-mint px-2.5 py-0.5 text-xs font-semibold text-forest whitespace-nowrap">
                      {formatCurrency(cat.pricePerKg)}/kg
                    </span>
                  </div>
                  <p className="mt-2 flex-1 text-sm text-ink-muted">{cat.description}</p>
                  {cat.examples?.length > 0 ? (
                    <ul className="mt-4 space-y-1.5 text-xs text-ink-muted">
                      {cat.examples.slice(0, 3).map((ex) => (
                        <li key={ex} className="flex items-center gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald shrink-0" />
                          {ex}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <div className="mt-5 pt-4 border-t border-line">
                    <Link href={pickupHref}>
                      <Button className="w-full" variant="primary" size="sm">
                        <Truck className="h-4 w-4" />
                        Request Pickup
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>
    </PublicShell>
  );
}
