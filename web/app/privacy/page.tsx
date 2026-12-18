import { PublicShell } from '@/components/site/public-shell';

export default function PrivacyPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8 space-y-6">
        <h1 className="font-heading text-3xl font-bold text-ink">Privacy Policy</h1>
        <p className="text-sm text-ink-muted">Last updated: {new Date().getFullYear()}</p>
        <div className="space-y-4 text-sm leading-relaxed text-ink-muted">
          <p>
            TerraLoop collects only the account, pickup address, and transaction details
            required to schedule waste collections, verify payments, and report recycling
            outcomes.
          </p>
          <p>
            Passwords are securely hashed via Better Auth, and API access is protected with
            signed JWT verification and strict role-based authorization. Payment card details
            are processed directly by SSLCommerz and are never stored on TerraLoop servers.
          </p>
          <p>
            For questions regarding your data, contact us at{' '}
            <a href="mailto:support@terraloop.eco" className="text-forest underline">
              support@terraloop.eco
            </a>
            .
          </p>
        </div>
      </div>
    </PublicShell>
  );
}
