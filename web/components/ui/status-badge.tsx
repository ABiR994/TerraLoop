import { Badge } from '@/components/ui/badge';
import type { PaymentStatus, ProcessingStatus, RequestStatus } from '@/lib/types';

const REQUEST_STYLE_MAP: Record<
  RequestStatus,
  { label: string; variant: 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'forest' | 'purple' }
> = {
  REQUESTED: { label: 'Requested', variant: 'warning' },
  APPROVED: { label: 'Approved', variant: 'info' },
  REJECTED: { label: 'Rejected', variant: 'danger' },
  SCHEDULED: { label: 'Scheduled', variant: 'purple' },
  COLLECTED: { label: 'Collected', variant: 'forest' },
  AWAITING_PAYMENT: { label: 'Awaiting Payment', variant: 'warning' },
  PAID: { label: 'Paid', variant: 'success' },
  COMPLETED: { label: 'Completed', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'neutral' },
};

const PAYMENT_STYLE_MAP: Record<
  PaymentStatus,
  { label: string; variant: 'neutral' | 'success' | 'warning' | 'danger' }
> = {
  UNPAID: { label: 'Unpaid', variant: 'neutral' },
  PENDING: { label: 'Pending', variant: 'warning' },
  PAID: { label: 'Paid', variant: 'success' },
  FAILED: { label: 'Failed', variant: 'danger' },
};

const PROCESSING_STYLE_MAP: Record<
  ProcessingStatus,
  { label: string; variant: 'warning' | 'success' }
> = {
  PENDING: { label: 'Pending', variant: 'warning' },
  PROCESSED: { label: 'Processed', variant: 'success' },
};

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const cfg = REQUEST_STYLE_MAP[status] ?? { label: status, variant: 'neutral' as const };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const cfg = PAYMENT_STYLE_MAP[status] ?? { label: status, variant: 'neutral' as const };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function ProcessingStatusBadge({ status }: { status: ProcessingStatus }) {
  const cfg = PROCESSING_STYLE_MAP[status] ?? { label: status, variant: 'warning' as const };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
