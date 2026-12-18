'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Leaf,
  MapPin,
  Recycle,
  ShieldCheck,
  Sparkles,
  Truck,
  Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { authClient } from '@/lib/auth-client';
import type { CollectionArea, WasteCategory } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Submit a collection request',
    desc: 'Select active waste categories, enter estimated weights, choose your pickup slot, and confirm.',
    icon: ClipboardCheck,
  },
  {
    step: '02',
    title: 'Admin approves the request',
    desc: 'Our operations team reviews your pickup details and assigns a verified field operator.',
    icon: ShieldCheck,
  },
  {
    step: '03',
    title: 'Operator collects the waste',
    desc: 'Your assigned operator confirms the schedule, weighs actual waste on pickup, and saves notes.',
    icon: Truck,
  },
  {
    step: '04',
    title: 'Customer pays the collection fee',
    desc: 'Final fee is calculated automatically on the backend from actual weight × saved unit price.',
    icon: CreditCard,
  },
  {
    step: '05',
    title: 'Waste is sorted and recycled',
    desc: 'Items are separated into recyclable and non-recyclable quantities and tracked to completion.',
    icon: Recycle,
  },
];

const BENEFITS = [
  {
    title: 'Verified Doorstep Collection',
    desc: 'Reliable pickup scheduling across approved city zones with dedicated field operators.',
    icon: Truck,
  },
  {
    title: 'Fair Weight-Based Pricing',
    desc: 'Estimates guide planning, while final fees are computed strictly from actual collected weight.',
    icon: Wallet,
  },
  {
    title: 'End-to-End Traceability',
    desc: 'Follow every request from submission to sorting, recycling center routing, and completion.',
    icon: CheckCircle2,
  },
  {
    title: 'Smarter Recycling Guidance',
    desc: 'Built-in AI assistant helps households and businesses separate materials correctly.',
    icon: Sparkles,
  },
];

const AWARENESS_TIPS = [
  {
    title: 'Rinse before you recycle',
    body: 'Clean plastic bottles, jars, and aluminum cans prevent contamination that ruins entire recycling batches.',
  },
  {
    title: 'Keep paper and cardboard dry',
    body: 'Wet or grease-stained paper cannot be pulped effectively. Flatten dry boxes before pickup.',
  },
  {
    title: 'Separate e-waste safely',
    body: 'Electronics contain valuable metals and hazardous materials that should never enter regular landfills.',
  },
];

export function HomeContent() {
  const { data: session } = authClient.useSession();
  const [categories, setCategories] = React.useState<WasteCategory[]>([]);
  const [areas, setAreas] = React.useState<CollectionArea[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    Promise.all([
      fetch('/api/v1/categories').then((r) => (r.ok ? r.json() : { data: [] })),
      fetch('/api/v1/areas').then((r) => (r.ok ? r.json() : { data: [] })),
    ])
      .then(([catJson, areaJson]) => {
        setCategories(Array.isArray(catJson.data) ? catJson.data : []);
        setAreas(Array.isArray(areaJson.data) ? areaJson.data : []);
      })
      .catch(() => {
        setCategories([]);
        setAreas([]);
      })
      .finally(() => setLoading(false));
  }, []);

  const pickupHref = session?.user ? '/dashboard/request-pickup' : '/register';

  return (
    <div>
      {/* Section 1: Hero */}
      <section className="relative overflow-hidden bg-sage/60 border-b border-line">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="space-y-6"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald/20 bg-white px-3.5 py-1.5 text-xs font-semibold text-forest">
              <Leaf className="h-3.5 w-3.5 text-emerald" />
              Smart Waste Collection &amp; Recycling
            </span>
            <h1 className="font-heading text-4xl font-bold leading-[1.1] tracking-tight text-ink sm:text-5xl lg:text-[3.4rem]">
              Make waste pickup effortless and recycling{' '}
              <span className="text-emerald">verifiable.</span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-ink-muted sm:text-lg">
              TerraLoop connects homes and businesses to scheduled waste collection,
              transparent weight-based billing, and certified recycling workflows — all
              in one clean platform.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href={pickupHref}>
                <Button size="lg" variant="primary">
                  Request Waste Pickup
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/services">
                <Button size="lg" variant="outline">
                  Explore Services
                </Button>
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="relative"
          >
            <div className="aspect-[4/3] overflow-hidden rounded-3xl border border-line bg-white shadow-lg">
              <img
                src="https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=1400&q=80"
                alt="Sorted recyclable materials ready for responsible collection"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-line bg-white p-4 shadow-md sm:absolute sm:-bottom-5 sm:-left-5 sm:mt-0 sm:max-w-xs">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-mint text-forest">
                <Recycle className="h-5 w-5" />
              </div>
              <div>
                <p className="font-heading text-sm font-semibold text-ink">
                  Closed-loop tracking
                </p>
                <p className="text-xs text-ink-muted">
                  Every collected kilogram is weighed, sorted, and recorded.
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Section 2: Dynamic Waste Categories */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald">
              Waste Categories
            </p>
            <h2 className="mt-1.5 font-heading text-3xl font-bold tracking-tight text-ink">
              What we collect &amp; recycle
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-ink-muted sm:text-base">
              Active waste categories managed live by TerraLoop administrators with clear
              per-kilogram collection pricing.
            </p>
          </div>
          <Link href="/waste-categories">
            <Button variant="outline" size="sm">
              View All Categories
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>

        {loading ? (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Card key={i} className="overflow-hidden">
                <Skeleton className="h-48 w-full rounded-none" />
                <div className="space-y-2.5 p-5">
                  <Skeleton className="h-5 w-1/2" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                </div>
              </Card>
            ))}
          </div>
        ) : categories.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-line bg-sage/40 p-10 text-center">
            <Recycle className="mx-auto h-8 w-8 text-emerald" />
            <p className="mt-3 font-heading text-base font-semibold text-ink">
              No active waste categories published yet
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              Once an Admin adds active categories in the dashboard, they appear here automatically.
            </p>
          </div>
        ) : (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => (
              <Card
                key={cat._id}
                className="flex flex-col overflow-hidden transition-shadow hover:shadow-md"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-sage">
                  <img
                    src={cat.imageUrl}
                    alt={cat.name}
                    className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-heading text-lg font-semibold text-ink">
                      {cat.name}
                    </h3>
                    <span className="rounded-full bg-mint/70 px-2.5 py-0.5 text-xs font-semibold text-forest whitespace-nowrap">
                      {formatCurrency(cat.pricePerKg)}/kg
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 flex-1 text-sm text-ink-muted">
                    {cat.description}
                  </p>
                  <div className="mt-4 pt-3 border-t border-line flex items-center justify-between">
                    <Link
                      href={`/waste-categories?category=${cat.slug}`}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:text-emerald transition-colors"
                    >
                      Learn More
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Section 3: Why Choose Us */}
      <section className="bg-sage/55 border-y border-line">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald">
              Why Choose TerraLoop
            </p>
            <h2 className="mt-1.5 font-heading text-3xl font-bold tracking-tight text-ink">
              Designed for transparency and cleaner cities
            </h2>
            <p className="mt-2 text-sm text-ink-muted sm:text-base">
              Built so every household, business, operator, and administrator stays aligned
              at each step.
            </p>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {BENEFITS.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} className="flex flex-col p-6">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-mint text-forest">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-heading text-base font-semibold text-ink">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">{item.desc}</p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 4: How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald">
            How It Works
          </p>
          <h2 className="mt-1.5 font-heading text-3xl font-bold tracking-tight text-ink">
            Five simple steps from pickup to recycling
          </h2>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {HOW_IT_WORKS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.step} className="relative flex flex-col p-5">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest text-white">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-heading text-2xl font-bold text-slate-200">
                    {item.step}
                  </span>
                </div>
                <h3 className="mt-4 font-heading text-sm font-semibold text-ink">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{item.desc}</p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Section 5: Recycling Awareness */}
      <section className="bg-forest text-white">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-green-300">
                Recycling Awareness
              </p>
              <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight sm:text-4xl">
                Better sorting starts at the source.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-green-100/85 sm:text-base">
                Proper household separation dramatically increases how much collected waste
                can actually be recycled instead of sent to landfills. Follow these quick
                habits before your next pickup.
              </p>
              <div className="mt-8 space-y-4">
                {AWARENESS_TIPS.map((tip) => (
                  <div
                    key={tip.title}
                    className="rounded-xl border border-white/15 bg-white/10 p-4"
                  >
                    <h3 className="font-heading text-sm font-semibold text-white">
                      {tip.title}
                    </h3>
                    <p className="mt-1 text-sm text-green-100/80">{tip.body}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="aspect-[4/3] overflow-hidden rounded-3xl border border-white/15">
              <img
                src="https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=1200&q=80"
                alt="Hands protecting young plant symbolizing sustainable recycling"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 6A: Active Service Areas */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald">
              Service Coverage
            </p>
            <h2 className="mt-1.5 font-heading text-3xl font-bold tracking-tight text-ink">
              Active collection areas
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted sm:text-base">
              Pickup requests are accepted in Admin-approved active zones to guarantee
              punctual operator dispatch and reliable service quality.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {areas.length > 0 ? (
              areas.map((area) => (
                <div
                  key={area._id}
                  className="inline-flex items-center gap-2 rounded-xl border border-line bg-sage/60 px-4 py-2.5 text-sm font-medium text-ink"
                >
                  <MapPin className="h-4 w-4 text-emerald" />
                  <span>{area.name}</span>
                  <span className="text-xs text-ink-muted">· {area.city}</span>
                </div>
              ))
            ) : (
              <p className="text-sm text-ink-muted">
                Active service areas are configured from the Admin dashboard.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Section 6B: Call to Action */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-line bg-sage p-8 sm:p-12 flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <h2 className="font-heading text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Ready to schedule your next waste pickup?
            </h2>
            <p className="mt-2 text-sm text-ink-muted sm:text-base">
              Request doorstep collection in under two minutes or ask the TerraLoop AI
              assistant how to sort your items.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href={pickupHref}>
              <Button size="lg" variant="primary">
                Request Waste Pickup
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/about">
              <Button size="lg" variant="outline">
                About TerraLoop
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
