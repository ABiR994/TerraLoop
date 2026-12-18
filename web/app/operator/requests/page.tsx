'use client';

import * as React from 'react';
import Link from 'next/link';
import { Eye, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { RequestStatusBadge } from '@/components/ui/status-badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiRequest } from '@/lib/api-client';
import type { CollectionRequest, PaginatedResponse } from '@/lib/types';
import { formatDate } from '@/lib/utils';

export default function OperatorRequestsPage() {
  const [requests, setRequests] = React.useState<CollectionRequest[]>([]);
  const [pagination, setPagination] = React.useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState('');
  const [sort, setSort] = React.useState('newest');
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: '10', sort });
      if (search.trim()) qs.set('search', search.trim());
      if (status) qs.set('requestStatus', status);
      const res = await apiRequest<PaginatedResponse<CollectionRequest>>(`/requests?${qs.toString()}`);
      setRequests(res.data ?? []);
      setPagination(res.pagination);
    } catch {
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, status, sort]);

  React.useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-heading text-2xl font-bold text-ink">My Assigned Requests</h2>
        <p className="text-sm text-ink-muted">
          You can only view and manage collection requests assigned to you by Admin.
        </p>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search request # or customer…"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              className="pl-9"
            />
          </div>
          <Select value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}>
            <option value="">All Statuses</option>
            <option value="APPROVED">APPROVED</option>
            <option value="SCHEDULED">SCHEDULED</option>
            <option value="COLLECTED">COLLECTED</option>
            <option value="AWAITING_PAYMENT">AWAITING PAYMENT</option>
            <option value="PAID">PAID</option>
            <option value="COMPLETED">COMPLETED</option>
          </Select>
          <Select value={sort} onChange={(e) => { setPage(1); setSort(e.target.value); }}>
            <option value="newest">Newest First</option>
            <option value="pickup_asc">Earliest Pickup</option>
            <option value="pickup_desc">Latest Pickup</option>
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
          </div>
        ) : requests.length === 0 ? (
          <div className="p-6">
            <EmptyState title="No assigned requests" description="Requests assigned to you by Admin will appear here." />
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Pickup Address</TableHead>
                  <TableHead>Preferred Date</TableHead>
                  <TableHead>Est. Weight</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((req) => {
                  const estWeight = req.items.reduce((sum, i) => sum + i.estimatedWeightKg, 0);
                  return (
                    <TableRow key={req._id}>
                      <TableCell className="font-semibold text-forest">{req.requestNumber}</TableCell>
                      <TableCell>{req.customerName}</TableCell>
                      <TableCell className="max-w-xs truncate text-ink-muted text-xs">{req.pickupAddress}</TableCell>
                      <TableCell className="text-ink-muted">{formatDate(req.preferredPickupDate)}</TableCell>
                      <TableCell>{estWeight.toFixed(1)} kg</TableCell>
                      <TableCell><RequestStatusBadge status={req.requestStatus} /></TableCell>
                      <TableCell className="text-right">
                        <Link href={`/operator/requests/${req._id}`}>
                          <Button variant="outline" size="sm">
                            <Eye className="h-3.5 w-3.5" /> Manage
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <Pagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}
