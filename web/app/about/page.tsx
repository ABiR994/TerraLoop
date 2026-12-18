import Link from 'next/link';
import { ArrowRight, Leaf, Recycle, ShieldCheck, Users } from 'lucide-react';
import { PublicShell } from '@/components/site/public-shell';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export default function AboutPage() {
  return (
    <PublicShell>
      <section className="bg-sage/60 border-b border-line">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald">
            About TerraLoop
          </p>
          <h1 className="mt-2 max-w-3xl font-heading text-4xl font-bold tracking-tight text-ink">
            Building cleaner cities through accountable waste recovery.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-muted">
            TerraLoop was designed to solve fragmented household waste disposal by uniting
            customers, trained field operators, and administrators on one transparent
            collection and recycling platform.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-3">
          <Card className="p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-mint text-forest">
              <Leaf className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-heading text-lg font-semibold text-ink">Our Mission</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Make responsible doorstep waste pickup accessible while diverting recyclable
              materials away from open dumps and landfills.
            </p>
          </Card>
          <Card className="p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-mint text-forest">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-heading text-lg font-semibold text-ink">
              Verified Operations
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Every collection is weighed on site, billed strictly from backend unit prices,
              and verified before sorting begins.
            </p>
          </Card>
          <Card className="p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-mint text-forest">
              <Users className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-heading text-lg font-semibold text-ink">
              Three Connected Roles
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Customers schedule pickups, Administrators govern pricing and dispatch, and
              Operators handle field collection and recycling sorting.
            </p>
          </Card>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-6 rounded-3xl border border-line bg-sage/60 p-8 sm:flex-row sm:items-center">
          <div className="flex items-start gap-4">
            <Recycle className="mt-1 h-8 w-8 text-emerald shrink-0" />
            <div>
              <h3 className="font-heading text-xl font-semibold text-ink">
                Start recycling smarter today
              </h3>
              <p className="mt-1 text-sm text-ink-muted">
                Browse active waste categories or create a free customer account.
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <Link href="/waste-categories">
              <Button variant="outline">View Categories</Button>
            </Link>
            <Link href="/register">
              <Button>
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
