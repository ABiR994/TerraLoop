'use client';

import * as React from 'react';
import { CreditCard, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Modal } from '@/components/ui/modal';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { PaymentStatusBadge } from '@/components/ui/status-badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiRequest } from '@/lib/api-client';
import type { PaginatedResponse, PaymentRecord } from '@/lib/types';
import { formatCurrency, formatDateTime } from '@/lib/utils';

export default function CustomerPaymentsPage() {
  const [payments, setPayments] = React.useState<PaymentRecord[]>([]);
  const [pagination, setPagination] = React.useState({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
  });
  const [page, setPage] = React.useState(1);
  const [loading, setLoading] = React.useState(true);
  const [selected, setSelected] = React.useState<PaymentRecord | null>(null);

  React.useEffect(() => {
    setLoading(true);
    apiRequest<PaginatedResponse<PaymentRecord>>(`/payments?page=${page}&limit=12`)
      .then((res) => {
        setPayments(res.data ?? []);
        setPagination(res.pagination);
      })
      .catch(() => setPayments([]))
      .finally(() => setLoading(false));
  }, [page]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-heading text-2xl font-bold text-ink">Payment History</h2>
        <p className="text-sm text-ink-muted">
          View all payment attempts and verified transactions for your collection requests.
        </p>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : payments.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<CreditCard className="h-6 w-6" />}
              title="No payments recorded yet"
              description="Payments appear here once your collected waste has a confirmed final fee."
            />
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request #</TableHead>
                  <TableHead>Transaction ID</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((p) => (
                  <TableRow key={p._id}>
                    <TableCell className="font-semibold text-forest">{p.requestNumber}</TableCell>
                    <TableCell className="font-mono text-xs">{p.transactionId}</TableCell>
                    <TableCell className="font-medium">{formatCurrency(p.amount)}</TableCell>
                    <TableCell>{p.paymentMethod ?? p.provider}</TableCell>
                    <TableCell className="text-ink-muted text-xs">
                      {formatDateTime(p.paidAt ?? p.createdAt)}
                    </TableCell>
                    <TableCell><PaymentStatusBadge status={p.status} /></TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => setSelected(p)}>
                        <Eye className="h-3.5 w-3.5" />
                        View Details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </Card>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Transaction Details"
        description={selected?.transactionId}
      >
        {selected ? (
          <div className="space-y-3 text-sm">
            <div className="flex justify-between"><span className="text-ink-muted">Request #</span><span className="font-semibold">{selected.requestNumber}</span></div>
            <div className="flex justify-between"><span className="text-ink-muted">Amount</span><span className="font-semibold">{formatCurrency(selected.amount)}</span></div>
            <div className="flex justify-between"><span className="text-ink-muted">Currency</span><span>{selected.currency}</span></div>
            <div className="flex justify-between"><span className="text-ink-muted">Provider</span><span>{selected.provider}</span></div>
            <div className="flex justify-between"><span className="text-ink-muted">Method</span><span>{selected.paymentMethod ?? '—'}</span></div>
            <div className="flex justify-between"><span className="text-ink-muted">Status</span><PaymentStatusBadge status={selected.status} /></div>
            <div className="flex justify-between"><span className="text-ink-muted">Date</span><span>{formatDateTime(selected.paidAt ?? selected.createdAt)}</span></div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
