import { CheckCircle2, Circle, XCircle } from 'lucide-react';
import type { RequestStatus } from '@/lib/types';

const STEPS: Array<{ status: RequestStatus; label: string }> = [
  { status: 'REQUESTED', label: 'Requested' },
  { status: 'APPROVED', label: 'Approved' },
  { status: 'SCHEDULED', label: 'Scheduled' },
  { status: 'COLLECTED', label: 'Collected' },
  { status: 'AWAITING_PAYMENT', label: 'Awaiting Payment' },
  { status: 'PAID', label: 'Paid' },
  { status: 'COMPLETED', label: 'Completed' },
];

export function RequestTimeline({ status }: { status: RequestStatus }) {
  if (status === 'REJECTED' || status === 'CANCELLED') {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
        <XCircle className="h-5 w-5 shrink-0" />
        <span>
          This request was <strong>{status}</strong> before completion.
        </span>
      </div>
    );
  }

  const currentIdx = STEPS.findIndex((s) => s.status === status);

  return (
    <div className="overflow-x-auto pb-2">
      <ol className="flex min-w-[640px] items-center justify-between gap-2">
        {STEPS.map((step, index) => {
          const done = currentIdx >= index;
          const isCurrent = currentIdx === index;
          return (
            <li key={step.status} className="flex flex-1 flex-col items-center text-center relative">
              {index > 0 ? (
                <div
                  className={`absolute right-1/2 top-3.5 -z-0 h-0.5 w-full ${
                    done ? 'bg-emerald' : 'bg-line'
                  }`}
                />
              ) : null}
              <div
                className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full border bg-white ${
                  done
                    ? 'border-emerald text-emerald'
                    : 'border-line text-slate-300'
                } ${isCurrent ? 'ring-4 ring-emerald/15' : ''}`}
              >
                {done ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <Circle className="h-3.5 w-3.5" />
                )}
              </div>
              <span
                className={`mt-2 text-[11px] font-medium leading-tight ${
                  done ? 'text-forest' : 'text-ink-muted'
                }`}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
