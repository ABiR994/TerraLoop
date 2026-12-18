'use client';

import * as React from 'react';
import { CheckCircle2, Eye, RefreshCw, Search, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { PaymentStatusBadge, RequestStatusBadge } from '@/components/ui/status-badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { apiRequest } from '@/lib/api-client';
import type { AuthUser, CollectionRequest, PaginatedResponse } from '@/lib/types';
import { formatCurrency, formatDate } from '@/lib/utils';

const REQUEST_FILTER_OPTIONS = [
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

export default function AdminRequestsPage() {
  const toast = useToast();
  const [requests, setRequests] = React.useState<CollectionRequest[]>([]);
  const [operators, setOperators] = React.useState<AuthUser[]>([]);
  const [pagination, setPagination] = React.useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState('');
  const [requestStatus, setRequestStatus] = React.useState('');
  const [paymentStatus, setPaymentStatus] = React.useState('');
  const [sort, setSort] = React.useState('newest');
  const [loading, setLoading] = React.useState(true);

  const [selected, setSelected] = React.useState<CollectionRequest | null>(null);
  const [assignModal, setAssignModal] = React.useState<{
    req: CollectionRequest;
    mode: 'approve' | 'reassign';
  } | null>(null);
  const [operatorId, setOperatorId] = React.useState('');
  const [rejectTarget, setRejectTarget] = React.useState<CollectionRequest | null>(null);
  const [rejectReason, setRejectReason] = React.useState('');
  const [actionBusy, setActionBusy] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: '10', sort });
      if (search.trim()) qs.set('search', search.trim());
      if (requestStatus) qs.set('requestStatus', requestStatus);
      if (paymentStatus) qs.set('paymentStatus', paymentStatus);
      const res = await apiRequest<PaginatedResponse<CollectionRequest>>(
        `/requests?${qs.toString()}`
      );
      setRequests(res.data ?? []);
      setPagination(res.pagination);
    } catch {
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, requestStatus, paymentStatus, sort]);

  React.useEffect(() => {
    load();
  }, [load]);

  React.useEffect(() => {
    apiRequest<PaginatedResponse<AuthUser>>('/users/operators?status=active&limit=100')
      .then((res) => {
        setOperators(res.data ?? []);
        if (res.data?.[0]) setOperatorId(res.data[0].id);
      })
      .catch(() => setOperators([]));
  }, []);

  const submitAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModal || !operatorId) return;
    setActionBusy(true);
    try {
      const endpoint =
        assignModal.mode === 'approve'
          ? `/requests/${assignModal.req._id}/approve`
          : `/requests/${assignModal.req._id}/reassign`;
      await apiRequest(endpoint, { method: 'PATCH', body: { operatorId } });
      toast.success(
        assignModal.mode === 'approve'
          ? 'Request approved and operator assigned.'
          : 'Operator reassigned.'
      );
      setAssignModal(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const submitReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || rejectReason.trim().length < 3) return;
    setActionBusy(true);
    try {
      await apiRequest(`/requests/${rejectTarget._id}/reject`, {
        method: 'PATCH',
        body: { reason: rejectReason.trim() },
      });
      toast.success('Request rejected and customer notified.');
      setRejectTarget(null);
      setRejectReason('');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not reject request.');
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-heading text-2xl font-bold text-ink">
          Manage Collection Requests
        </h2>
        <p className="text-sm text-ink-muted">
          Review incoming requests, assign or reassign active operators, and monitor payment
          &amp; completion status.
        </p>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
          <Select
            value={requestStatus}
            onChange={(e) => {
              setPage(1);
              setRequestStatus(e.target.value);
            }}
          >
            {REQUEST_FILTER_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt ? opt.replace(/_/g, ' ') : 'All Request Statuses'}
              </option>
            ))}
          </Select>
          <Select
            value={paymentStatus}
            onChange={(e) => {
              setPage(1);
              setPaymentStatus(e.target.value);
            }}
          >
            <option value="">All Payment Statuses</option>
            <option value="UNPAID">UNPAID</option>
            <option value="PENDING">PENDING</option>
            <option value="PAID">PAID</option>
            <option value="FAILED">FAILED</option>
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
            <option value="pickup_asc">Pickup Date (Soonest)</option>
            <option value="fee_desc">Highest Fee</option>
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
          </div>
        ) : requests.length === 0 ? (
          <div className="p-6">
            <EmptyState title="No matching collection requests" description="Try adjusting your search or filter criteria." />
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Area</TableHead>
                  <TableHead>Operator</TableHead>
                  <TableHead>Fee</TableHead>
                  <TableHead>Request Status</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((req) => (
                  <TableRow key={req._id}>
                    <TableCell className="font-semibold text-forest">{req.requestNumber}</TableCell>
                    <TableCell>
                      <p className="font-medium text-ink">{req.customerName}</p>
                      <p className="text-xs text-ink-muted">{req.customerEmail}</p>
                    </TableCell>
                    <TableCell className="text-ink-muted">{req.areaName}</TableCell>
                    <TableCell className="text-ink-muted">
                      {req.assignedOperatorName ?? 'Unassigned'}
                    </TableCell>
                    <TableCell>{formatCurrency(req.finalFee ?? req.estimatedFee)}</TableCell>
                    <TableCell><RequestStatusBadge status={req.requestStatus} /></TableCell>
                    <TableCell><PaymentStatusBadge status={req.paymentStatus} /></TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button variant="outline" size="sm" onClick={() => setSelected(req)}>
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        {req.requestStatus === 'REQUESTED' ? (
                          <Button
                            size="sm"
                            variant="emerald"
                            onClick={() => {
                              setAssignModal({ req, mode: 'approve' });
                              if (operators[0]) setOperatorId(operators[0].id);
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </Button>
                        ) : null}
                        {['APPROVED', 'SCHEDULED'].includes(req.requestStatus) ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setAssignModal({ req, mode: 'reassign' });
                              setOperatorId(req.assignedOperatorId || operators[0]?.id || '');
                            }}
                          >
                            <RefreshCw className="h-3.5 w-3.5" /> Reassign
                          </Button>
                        ) : null}
                        {['REQUESTED', 'APPROVED', 'SCHEDULED'].includes(req.requestStatus) ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-red-600"
                            onClick={() => setRejectTarget(req)}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                      </div>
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
        open={Boolean(assignModal)}
        onClose={() => setAssignModal(null)}
        title={assignModal?.mode === 'approve' ? 'Approve & Assign Operator' : 'Reassign Operator'}
        description={assignModal ? `Request ${assignModal.req.requestNumber}` : undefined}
      >
        <form onSubmit={submitAssign} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Select Active Operator *</Label>
            <Select required value={operatorId} onChange={(e) => setOperatorId(e.target.value)}>
              {operators.length === 0 ? (
                <option value="">No active operators available</option>
              ) : (
                operators.map((op) => (
                  <option key={op.id} value={op.id}>
                    {op.name} ({op.email})
                  </option>
                ))
              )}
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAssignModal(null)}>Cancel</Button>
            <Button type="submit" loading={actionBusy} disabled={!operatorId}>
              {assignModal?.mode === 'approve' ? 'Approve Request' : 'Confirm Reassign'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Collection Request"
        description={rejectTarget ? `Provide a clear reason for rejecting ${rejectTarget.requestNumber}.` : undefined}
      >
        <form onSubmit={submitReject} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Rejection Reason *</Label>
            <Textarea
              required
              minLength={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Outside active service slot capacity."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRejectTarget(null)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={actionBusy}>Reject Request</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.requestNumber}
        description={selected ? `Submitted by ${selected.customerName}` : undefined}
      >
        {selected ? (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div><p className="text-xs text-ink-muted">Address</p><p className="font-medium">{selected.pickupAddress}</p></div>
              <div><p className="text-xs text-ink-muted">Preferred Date</p><p className="font-medium">{formatDate(selected.preferredPickupDate)}</p></div>
              <div><p className="text-xs text-ink-muted">Estimated Fee</p><p className="font-medium">{formatCurrency(selected.estimatedFee)}</p></div>
              <div><p className="text-xs text-ink-muted">Final Fee</p><p className="font-medium">{selected.finalFee != null ? formatCurrency(selected.finalFee) : 'Pending'}</p></div>
            </div>
            <div className="rounded-lg border border-line divide-y divide-line">
              {selected.items.map((item) => (
                <div key={item.categoryId} className="flex justify-between px-3 py-2">
                  <span>{item.categoryName} ({item.estimatedWeightKg} kg est.)</span>
                  <span className="font-medium">
                    {item.actualWeightKg !== undefined ? `${item.actualWeightKg} kg actual` : `${formatCurrency(item.unitPricePerKg)}/kg`}
                  </span>
                </div>
              ))}
            </div>
            {selected.rejectionReason ? (
              <p className="rounded-lg bg-red-50 p-3 text-red-700 text-xs">
                <strong>Rejected:</strong> {selected.rejectionReason}
              </p>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
