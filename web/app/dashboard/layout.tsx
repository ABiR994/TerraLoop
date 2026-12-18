'use client';

import {
  CreditCard,
  LayoutDashboard,
  ListChecks,
  PlusCircle,
  Sparkles,
  User,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/auth-guard';
import { DashboardShell, type SidebarItem } from '@/components/dashboard/dashboard-shell';

const CUSTOMER_ITEMS: SidebarItem[] = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/dashboard/request-pickup', label: 'Request Pickup', icon: PlusCircle },
  { href: '/dashboard/requests', label: 'My Requests', icon: ListChecks },
  { href: '/dashboard/payments', label: 'Payments', icon: CreditCard },
  { href: '/dashboard/assistant', label: 'AI Assistant', icon: Sparkles },
  { href: '/dashboard/profile', label: 'Profile', icon: User },
];

export default function CustomerDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard allowedRoles={['CUSTOMER']}>
      <DashboardShell title="Customer Dashboard" roleLabel="Customer" items={CUSTOMER_ITEMS}>
        {children}
      </DashboardShell>
    </AuthGuard>
  );
}
