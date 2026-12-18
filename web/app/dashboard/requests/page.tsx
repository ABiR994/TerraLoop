'use client';

import * as React from 'react';
import Link from 'next/link';
import { Eye, PlusCircle, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { PaymentStatusBadge, RequestStatusBadge } from '@/components/ui/status-badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiRequest } from '@/lib/api-client';
import type { CollectionRequest, PaginatedResponse } from '@/lib/types';
import { formatCurrency, formatDate } from '@/lib/utils';

const STATUS_OPTIONS = [
  '',
  'REQUESTED',
  'APPROVED',
  'SCHEDULED',
  'COLLECTED',
  'AWAITING_PAYMENT',
  'PAID',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
];

export default function CustomerRequestsPage() {
  const [data, setData] = React.useState<CollectionRequest[]>([]);
  const [pagination, setPagination] = React.useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState('');
  const [sort, setSort] = React.useState('newest');
  const [page, setPage] = React.useState(1);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '10',
        sort,
      });
      if (search.trim()) qs.set('search', search.trim());
      if (status) qs.set('requestStatus', status);
      const res = await apiRequest<PaginatedResponse<CollectionRequest>>(
        `/requests?${qs.toString()}`
      );
      setData(res.data ?? []);
      setPagination(res.pagination);
    } catch {
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, status, sort]);

  React.useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-heading text-2xl font-bold text-ink">
            My Collection Requests
          </h2>
          <p className="text-sm text-ink-muted">
            Search, filter, and track every waste pickup request you have submitted.
          </p>
        </div>
        <Link href="/dashboard/request-pickup">
          <Button size="sm">
            <PlusCircle className="h-4 w-4" />
            New Request
          </Button>
        </Link>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search request number…"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              className="pl-9"
            />
          </div>
          <Select
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt ? opt.replace(/_/g, ' ') : 'All Request Statuses'}
              </option>
            ))}
          </Select>
          <Select
            value={sort}
            onChange={(e) => {
              setPage(1);
              setSort(e.target.value);
            }}
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="pickup_desc">Latest Pickup Date</option>
            <option value="pickup_asc">Earliest Pickup Date</option>
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : data.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No collection requests found"
              description="Submit a waste pickup request to get started."
              action={
                <Link href="/dashboard/request-pickup">
                  <Button size="sm">Request Pickup</Button>
                </Link>
              }
            />
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request #</TableHead>
                  <TableHead>Area</TableHead>
                  <TableHead>Preferred Date</TableHead>
                  <TableHead>Fee</TableHead>
                  <TableHead>Request Status</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((req) => (
                  <TableRow key={req._id}>
                    <TableCell className="font-semibold text-forest">
                      {req.requestNumber}
                    </TableCell>
                    <TableCell className="text-ink-muted">{req.areaName}</TableCell>
                    <TableCell className="text-ink-muted">
                      {formatDate(req.preferredPickupDate)}
                    </TableCell>
                    <TableCell>{formatCurrency(req.finalFee ?? req.estimatedFee)}</TableCell>
                    <TableCell><RequestStatusBadge status={req.requestStatus} /></TableCell>
                    <TableCell><PaymentStatusBadge status={req.paymentStatus} /></TableCell>
                    <TableCell className="text-right">
                      <Link href={`/dashboard/requests/${req._id}`}>
                        <Button variant="outline" size="sm">
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </Button>
                      </Link>
                    </TableCell>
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
