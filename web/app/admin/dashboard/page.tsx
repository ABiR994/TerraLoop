'use client';

import * as React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  DollarSign,
  Recycle,
  Scale,
  Truck,
  Users,
} from 'lucide-react';
import { StatCard } from '@/components/dashboard/stat-card';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiRequest } from '@/lib/api-client';
import { formatCurrency } from '@/lib/utils';

const PIE_COLORS = ['#14532d', '#16a34a', '#0284c7', '#d97706', '#7c3aed', '#dc2626', '#64748b'];

interface AdminAnalytics {
  summary: {
    totalCustomers: number;
    totalOperators: number;
    totalRequests: number;
    pendingRequests: number;
    scheduledPickups: number;
    completedRequests: number;
    totalWasteCollectedKg: number;
    totalRecycledWasteKg: number;
    totalRevenue: number;
  };
  monthlyRequests: Array<{ month: string; requests: number; collectedKg: number }>;
  monthlyRevenue: Array<{ month: string; revenue: number }>;
  wasteByCategory: Array<{ category: string; weightKg: number }>;
  recycledVsNonRecycled: Array<{ name: string; value: number }>;
  statusDistribution: Array<{ status: string; count: number }>;
  areaStats: Array<{ area: string; requests: number; weightKg: number }>;
  centerPerformance: Array<{
    center: string;
    recyclableKg: number;
    nonRecyclableKg: number;
    records: number;
  }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = React.useState<AdminAnalytics | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    apiRequest<{ data: AdminAnalytics }>('/analytics/admin')
      .then((res) => setData(res.data))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load analytics.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 9 }).map((_, i) => (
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

  if (error || !data) {
    return (
      <Card className="p-6 text-sm text-red-600">{error ?? 'Unable to load dashboard.'}</Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-2xl font-bold text-ink">Platform Overview</h2>
        <p className="text-sm text-ink-muted">
          Live operational statistics powered by MongoDB aggregation pipelines.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Total Customers" value={data.summary.totalCustomers} icon={Users} />
        <StatCard label="Total Operators" value={data.summary.totalOperators} icon={Truck} />
        <StatCard label="Total Collection Requests" value={data.summary.totalRequests} icon={ClipboardList} />
        <StatCard label="Pending Requests" value={data.summary.pendingRequests} icon={Clock} />
        <StatCard label="Scheduled Pickups" value={data.summary.scheduledPickups} icon={CalendarClock} />
        <StatCard label="Completed Requests" value={data.summary.completedRequests} icon={CheckCircle2} />
        <StatCard label="Total Waste Collected" value={`${data.summary.totalWasteCollectedKg} kg`} icon={Scale} />
        <StatCard label="Total Recycled Waste" value={`${data.summary.totalRecycledWasteKg} kg`} icon={Recycle} />
        <StatCard label="Total Revenue" value={formatCurrency(data.summary.totalRevenue)} icon={DollarSign} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Monthly Collection Requests</CardTitle>
            <CardDescription>Request volume trend by month.</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {data.monthlyRequests.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-ink-muted">No data yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthlyRequests}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="requests" name="Requests" fill="#14532d" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Monthly Revenue</CardTitle>
            <CardDescription>Verified PAID payment totals per month.</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {data.monthlyRevenue.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-ink-muted">No verified revenue yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.monthlyRevenue}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="revenue" name="Revenue (BDT)" stroke="#16a34a" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Waste Category Distribution</CardTitle>
            <CardDescription>Actual collected weight (kg) by category.</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {data.wasteByCategory.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-ink-muted">No collected waste yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.wasteByCategory} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="category" width={110} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="weightKg" name="Weight (kg)" fill="#16a34a" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recycled vs Non-Recycled Waste</CardTitle>
            <CardDescription>Sorting outcomes from processed records.</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {data.recycledVsNonRecycled.every((d) => d.value === 0) ? (
              <div className="flex h-full items-center justify-center text-sm text-ink-muted">No recycling records yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.recycledVsNonRecycled}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={88}
                    label
                  >
                    <Cell fill="#16a34a" />
                    <Cell fill="#94a3b8" />
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Request Status Distribution</CardTitle>
            <CardDescription>Current breakdown across all lifecycle states.</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {data.statusDistribution.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-ink-muted">No requests yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.statusDistribution}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={88}
                  >
                    {data.statusDistribution.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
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
            <CardTitle>Area-Wise Collection Stats</CardTitle>
            <CardDescription>Volume and collected weight per service area.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {data.areaStats.length === 0 ? (
              <p className="p-6 text-center text-sm text-ink-muted">No area statistics yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Service Area</TableHead>
                    <TableHead>Requests</TableHead>
                    <TableHead>Collected (kg)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.areaStats.map((row) => (
                    <TableRow key={row.area}>
                      <TableCell className="font-medium">{row.area}</TableCell>
                      <TableCell>{row.requests}</TableCell>
                      <TableCell>{row.weightKg} kg</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {data.centerPerformance.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Recycling Center Performance</CardTitle>
            <CardDescription>Recyclable and non-recyclable tonnage per facility.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Recycling Center</TableHead>
                  <TableHead>Records</TableHead>
                  <TableHead>Recyclable (kg)</TableHead>
                  <TableHead>Non-Recyclable (kg)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.centerPerformance.map((row) => (
                  <TableRow key={row.center}>
                    <TableCell className="font-medium">{row.center}</TableCell>
                    <TableCell>{row.records}</TableCell>
                    <TableCell className="font-semibold text-emerald">{row.recyclableKg} kg</TableCell>
                    <TableCell className="text-ink-muted">{row.nonRecyclableKg} kg</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
