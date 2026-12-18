'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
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
  PackageCheck,
  Scale,
  Truck,
} from 'lucide-react';
import { StatCard } from '@/components/dashboard/stat-card';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { RequestStatusBadge } from '@/components/ui/status-badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiRequest } from '@/lib/api-client';
import type { CollectionRequest } from '@/lib/types';
import { formatDate } from '@/lib/utils';

const COLORS = ['#14532d', '#16a34a', '#0284c7', '#d97706', '#7c3aed', '#64748b'];

interface OperatorAnalytics {
  summary: {
    totalAssigned: number;
    newAssigned: number;
    scheduledPickups: number;
    collectedRequests: number;
    completedRequests: number;
    totalCollectedWeightKg: number;
  };
  statusDistribution: Array<{ status: string; count: number }>;
  categoryDistribution: Array<{ category: string; weightKg: number }>;
  recentAssigned: CollectionRequest[];
}

export default function OperatorDashboardPage() {
  const [data, setData] = React.useState<OperatorAnalytics | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    apiRequest<{ data: OperatorAnalytics }>('/analytics/operator')
      .then((res) => setData(res.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  if (!data) {
    return <Card className="p-6 text-sm text-red-600">Failed to load operator overview.</Card>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-2xl font-bold text-ink">Field Operations Overview</h2>
        <p className="text-sm text-ink-muted">
          Track pickups assigned to you, schedule collections, and monitor sorted weights.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Total Assigned" value={data.summary.totalAssigned} icon={ClipboardList} />
        <StatCard label="New Assigned" value={data.summary.newAssigned} icon={Truck} />
        <StatCard label="Scheduled Pickups" value={data.summary.scheduledPickups} icon={CalendarClock} />
        <StatCard label="Collected Requests" value={data.summary.collectedRequests} icon={PackageCheck} />
        <StatCard label="Completed Requests" value={data.summary.completedRequests} icon={CheckCircle2} />
        <StatCard
          label="Total Collected Weight"
          value={`${data.summary.totalCollectedWeightKg} kg`}
          icon={Scale}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Collection Statistics</CardTitle>
            <CardDescription>Breakdown of your assigned requests by status.</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {data.statusDistribution.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-ink-muted">No assignments yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.statusDistribution}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    outerRadius={88}
                  >
                    {data.statusDistribution.map((_, idx) => (
                      <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Waste Category Distribution</CardTitle>
            <CardDescription>Weight (kg) handled across waste streams.</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {data.categoryDistribution.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-ink-muted">No waste data yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.categoryDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="weightKg" name="Weight (kg)" fill="#16a34a" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Assigned Requests</CardTitle>
            <CardDescription>Quick access to your latest pickups.</CardDescription>
          </div>
          <Link
            href="/operator/requests"
            className="inline-flex items-center gap-1 text-xs font-semibold text-forest hover:text-emerald"
          >
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent className="p-0">
          {data.recentAssigned.length === 0 ? (
            <p className="p-6 text-center text-sm text-ink-muted">No requests assigned to you yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Area</TableHead>
                  <TableHead>Preferred Date</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.recentAssigned.map((req) => (
                  <TableRow key={req._id}>
                    <TableCell>
                      <Link href={`/operator/requests/${req._id}`} className="font-semibold text-forest hover:underline">
                        {req.requestNumber}
                      </Link>
                    </TableCell>
                    <TableCell>{req.customerName}</TableCell>
                    <TableCell className="text-ink-muted">{req.areaName}</TableCell>
                    <TableCell className="text-ink-muted">{formatDate(req.preferredPickupDate)}</TableCell>
                    <TableCell><RequestStatusBadge status={req.requestStatus} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
