'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Info, Recycle, Search } from 'lucide-react';
import { PublicShell } from '@/components/site/public-shell';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { authClient } from '@/lib/auth-client';
import type { WasteCategory } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';

export default function WasteCategoriesPage() {
  const { data: session } = authClient.useSession();
  const [categories, setCategories] = React.useState<WasteCategory[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [selected, setSelected] = React.useState<WasteCategory | null>(null);

  React.useEffect(() => {
    fetch('/api/v1/categories')
      .then((res) => (res.ok ? res.json() : { data: [] }))
      .then((json: { data?: WasteCategory[] }) => {
        setCategories(Array.isArray(json.data) ? json.data : []);
      })
      .catch(() => setCategories([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = categories.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.description.toLowerCase().includes(search.toLowerCase())
  );

  const pickupHref = session?.user ? '/dashboard/request-pickup' : '/register';

  return (
    <PublicShell>
      <section className="bg-sage/60 border-b border-line">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-16 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald">
              Accepted Streams
            </p>
            <h1 className="mt-2 font-heading text-4xl font-bold tracking-tight text-ink">
              Waste Categories
            </h1>
            <p className="mt-2 max-w-2xl text-base text-ink-muted">
              Browse active waste categories accepted by TerraLoop, accepted examples, and
              current collection pricing per kilogram.
            </p>
          </div>
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search categories…"
              className="pl-9"
            />
          </div>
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
                  <Skeleton className="h-4 w-2/3" />
                </div>
              </Card>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Recycle className="h-6 w-6" />}
            title="No waste categories found"
            description="Try a different search keyword or check back once new categories are activated."
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((cat) => (
              <Card key={cat._id} className="flex flex-col overflow-hidden">
                <div className="aspect-[16/10] w-full overflow-hidden bg-sage">
                  <img
                    src={cat.imageUrl}
                    alt={cat.name}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-heading text-lg font-semibold text-ink">
                      {cat.name}
                    </h2>
                    <span className="rounded-full bg-mint px-2.5 py-0.5 text-xs font-semibold text-forest">
                      {formatCurrency(cat.pricePerKg)}/kg
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm text-ink-muted">
                    {cat.description}
                  </p>
                  {cat.examples?.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {cat.examples.slice(0, 4).map((ex) => (
                        <span
                          key={ex}
                          className="rounded-md bg-sage px-2 py-0.5 text-xs text-ink-muted"
                        >
                          {ex}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  <div className="mt-auto flex items-center gap-2 pt-5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => setSelected(cat)}
                    >
                      <Info className="h-3.5 w-3.5" />
                      Details
                    </Button>
                    <Link href={pickupHref} className="flex-1">
                      <Button size="sm" className="w-full">
                        Request Pickup
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name}
        description={
          selected ? `Collection rate: ${formatCurrency(selected.pricePerKg)} per kg` : undefined
        }
      >
        {selected ? (
          <div className="space-y-4">
            <div className="aspect-[16/9] w-full overflow-hidden rounded-xl bg-sage">
              <img
                src={selected.imageUrl}
                alt={selected.name}
                className="h-full w-full object-cover"
              />
            </div>
            <p className="text-sm leading-relaxed text-ink-muted">{selected.description}</p>
            {selected.examples?.length > 0 ? (
              <div>
                <h4 className="font-heading text-sm font-semibold text-ink">
                  Accepted Waste Examples
                </h4>
                <ul className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {selected.examples.map((ex) => (
                    <li key={ex} className="flex items-center gap-2 text-sm text-ink-muted">
                      <CheckCircle2 className="h-4 w-4 text-emerald shrink-0" />
                      {ex}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setSelected(null)}>
                Close
              </Button>
              <Link href={pickupHref}>
                <Button>
                  Request Pickup
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        ) : null}
      </Modal>
    </PublicShell>
  );
}
