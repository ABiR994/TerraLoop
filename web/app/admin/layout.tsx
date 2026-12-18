'use client';

import {
  Building2,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  MapPin,
  Tags,
  User,
  Users,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/auth-guard';
import { DashboardShell, type SidebarItem } from '@/components/dashboard/dashboard-shell';

const ADMIN_ITEMS: SidebarItem[] = [
  { href: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/requests', label: 'Collection Requests', icon: ClipboardList },
  { href: '/admin/categories', label: 'Waste Categories', icon: Tags },
  { href: '/admin/operators', label: 'Operators', icon: Users },
  { href: '/admin/areas', label: 'Service Areas', icon: MapPin },
  { href: '/admin/centers', label: 'Recycling Centers', icon: Building2 },
  { href: '/admin/payments', label: 'Payments', icon: CreditCard },
  { href: '/admin/profile', label: 'Profile', icon: User },
];

export default function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard allowedRoles={['ADMIN']}>
      <DashboardShell title="Admin Dashboard" roleLabel="Admin" items={ADMIN_ITEMS}>
        {children}
      </DashboardShell>
    </AuthGuard>
  );
}
