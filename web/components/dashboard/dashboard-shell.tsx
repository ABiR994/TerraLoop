'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LogOut, Menu, X } from 'lucide-react';
import { BrandLogo } from '@/components/brand/logo';
import { NotificationBell } from '@/components/dashboard/notification-bell';
import { authClient, clearAuthTokenCache } from '@/lib/auth-client';
import { cn } from '@/lib/utils';

export interface SidebarItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface DashboardShellProps {
  title: string;
  roleLabel: string;
  items: SidebarItem[];
  children: React.ReactNode;
}

export function DashboardShell({
  title,
  roleLabel,
  items,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  const user = session?.user as
    | { name?: string; email?: string; image?: string | null }
    | undefined;

  React.useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    await authClient.signOut();
    clearAuthTokenCache();
    router.replace('/login');
    router.refresh();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-line">
      <div className="flex h-16 items-center justify-between border-b border-line px-5">
        <BrandLogo />
        <button
          type="button"
          className="rounded-lg p-1.5 text-ink-muted hover:bg-sage lg:hidden cursor-pointer"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 pt-4 pb-2">
        <span className="inline-flex items-center rounded-full bg-mint/70 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-forest">
          {roleLabel} Portal
        </span>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
        {items.map((item) => {
          const Icon = item.icon;
          const isRoot =
            item.href === '/dashboard' ||
            item.href === '/admin/dashboard' ||
            item.href === '/operator/dashboard';
          const active = isRoot
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                active
                  ? 'bg-forest text-white shadow-xs'
                  : 'text-ink-muted hover:bg-sage hover:text-ink'
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-line p-3 space-y-2">
        <div className="flex items-center gap-2.5 rounded-lg bg-sage/60 px-3 py-2">
          {user?.image ? (
            <img
              src={user.image}
              alt={user.name ?? 'User'}
              className="h-8 w-8 rounded-full object-cover shrink-0"
            />
          ) : (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-forest text-xs font-bold text-white">
              {(user?.name ?? 'U').slice(0, 1).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-ink">{user?.name}</p>
            <p className="truncate text-[11px] text-ink-muted">{user?.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-sage/45">
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {drawerOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 max-w-[82vw]">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-line bg-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink hover:bg-sage lg:hidden cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate font-heading text-lg font-semibold text-ink sm:text-xl">
              {title}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="hidden sm:inline-block text-xs font-medium text-ink-muted hover:text-forest"
            >
              Public Site
            </Link>
            <NotificationBell />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 w-full">{children}</main>
      </div>
    </div>
  );
}
