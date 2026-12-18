'use client';

import * as React from 'react';
import { Card } from '@/components/ui/card';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { PaymentStatusBadge } from '@/components/ui/status-badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiRequest } from '@/lib/api-client';
import type { PaginatedResponse, PaymentRecord } from '@/lib/types';
import { formatCurrency, formatDateTime } from '@/lib/utils';

export default function AdminPaymentsPage() {
  const [payments, setPayments] = React.useState<PaymentRecord[]>([]);
  const [pagination, setPagination] = React.useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [page, setPage] = React.useState(1);
  const [loading, setLoading] = React.useState(true);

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
        <h2 className="font-heading text-2xl font-bold text-ink">Payment Transactions</h2>
        <p className="text-sm text-ink-muted">All SSLCommerz payment records across the platform.</p>
      </div>
      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Transaction ID</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((p) => (
                  <TableRow key={p._id}>
                    <TableCell className="font-semibold text-forest">{p.requestNumber}</TableCell>
                    <TableCell>{p.customerName || '—'}</TableCell>
                    <TableCell className="font-mono text-xs">{p.transactionId}</TableCell>
                    <TableCell className="font-medium">{formatCurrency(p.amount)}</TableCell>
                    <TableCell><PaymentStatusBadge status={p.status} /></TableCell>
                    <TableCell className="text-xs text-ink-muted">{formatDateTime(p.paidAt ?? p.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}
