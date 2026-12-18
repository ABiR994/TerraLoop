'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  CreditCard,
  PlusCircle,
  Scale,
} from 'lucide-react';
import { StatCard } from '@/components/dashboard/stat-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { PaymentStatusBadge, RequestStatusBadge } from '@/components/ui/status-badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiRequest } from '@/lib/api-client';
import type { CollectionRequest } from '@/lib/types';
import { formatCurrency, formatDate } from '@/lib/utils';

interface CustomerAnalytics {
  summary: {
    totalRequests: number;
    pendingRequests: number;
    scheduledPickups: number;
    completedCollections: number;
    totalWasteCollectedKg: number;
    totalAmountPaid: number;
  };
  statusDistribution: Array<{ status: string; count: number }>;
  recentRequests: CollectionRequest[];
}

export default function CustomerDashboardPage() {
  const [data, setData] = React.useState<CustomerAnalytics | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    apiRequest<{ data: CustomerAnalytics }>('/analytics/customer')
      .then((res) => setData(res.data))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card className="p-6 text-sm text-red-600">
        {error ?? 'Unable to load dashboard metrics.'}
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-heading text-2xl font-bold text-ink">Welcome back</h2>
          <p className="text-sm text-ink-muted">
            Track your waste collection requests, pickups, and verified payments.
          </p>
        </div>
        <Link href="/dashboard/request-pickup">
          <Button>
            <PlusCircle className="h-4 w-4" />
            Request Waste Pickup
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Total Requests" value={data.summary.totalRequests} icon={ClipboardList} />
        <StatCard label="Pending Requests" value={data.summary.pendingRequests} icon={Clock} />
        <StatCard label="Scheduled Pickups" value={data.summary.scheduledPickups} icon={CalendarClock} />
        <StatCard
          label="Completed Collections"
          value={data.summary.completedCollections}
          icon={CheckCircle2}
        />
        <StatCard
          label="Total Waste Collected"
          value={`${data.summary.totalWasteCollectedKg} kg`}
          icon={Scale}
        />
        <StatCard
          label="Total Amount Paid"
          value={formatCurrency(data.summary.totalAmountPaid)}
          icon={CreditCard}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Recent Collection Requests</CardTitle>
              <CardDescription>Your latest five pickup submissions.</CardDescription>
            </div>
            <Link
              href="/dashboard/requests"
              className="inline-flex items-center gap-1 text-xs font-semibold text-forest hover:text-emerald"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {data.recentRequests.length === 0 ? (
              <p className="p-6 text-center text-sm text-ink-muted">
                No requests yet. Submit your first waste pickup request!
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Request #</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Fee</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Payment</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recentRequests.map((req) => (
                    <TableRow key={req._id}>
                      <TableCell>
                        <Link
                          href={`/dashboard/requests/${req._id}`}
                          className="font-semibold text-forest hover:underline"
                        >
                          {req.requestNumber}
                        </Link>
                      </TableCell>
                      <TableCell className="text-ink-muted">
                        {formatDate(req.preferredPickupDate)}
                      </TableCell>
                      <TableCell>{formatCurrency(req.finalFee ?? req.estimatedFee)}</TableCell>
                      <TableCell><RequestStatusBadge status={req.requestStatus} /></TableCell>
                      <TableCell><PaymentStatusBadge status={req.paymentStatus} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Request Status Overview</CardTitle>
            <CardDescription>Counts grouped from your records.</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {data.statusDistribution.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-ink-muted">
                No data to display yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.statusDistribution} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="status"
                    width={110}
                    tick={{ fontSize: 10 }}
                  />
                  <Tooltip />
                  <Bar dataKey="count" fill="#16a34a" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
