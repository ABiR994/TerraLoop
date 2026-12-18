import { PublicShell } from '@/components/site/public-shell';

export default function TermsPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8 space-y-6">
        <h1 className="font-heading text-3xl font-bold text-ink">Terms and Conditions</h1>
        <p className="text-sm text-ink-muted">Last updated: {new Date().getFullYear()}</p>
        <div className="space-y-4 text-sm leading-relaxed text-ink-muted">
          <p>
            Estimated weights entered during pickup submission are for initial planning only.
            Final collection fees are calculated exclusively on the backend using actual
            weights recorded by the assigned operator and the saved category unit prices.
          </p>
          <p>
            Customers may cancel a collection request directly only while its status is
            REQUESTED, APPROVED, or SCHEDULED. Once waste collection begins, cancellations
            are no longer available through the self-service portal.
          </p>
          <p>
            Recycling sorting and completion occur after payment is verified as PAID by the
            payment gateway&apos;s server-side validation mechanism.
          </p>
        </div>
      </div>
    </PublicShell>
  );
}
