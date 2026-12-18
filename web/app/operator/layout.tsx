'use client';

import {
  ClipboardList,
  LayoutDashboard,
  Recycle,
  User,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/auth-guard';
import { DashboardShell, type SidebarItem } from '@/components/dashboard/dashboard-shell';

const OPERATOR_ITEMS: SidebarItem[] = [
  { href: '/operator/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/operator/requests', label: 'Assigned Requests', icon: ClipboardList },
  { href: '/operator/recycling', label: 'Waste Recycling', icon: Recycle },
  { href: '/operator/profile', label: 'Profile', icon: User },
];

export default function OperatorDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard allowedRoles={['OPERATOR']}>
      <DashboardShell title="Operator Dashboard" roleLabel="Operator" items={OPERATOR_ITEMS}>
        {children}
      </DashboardShell>
    </AuthGuard>
  );
}
