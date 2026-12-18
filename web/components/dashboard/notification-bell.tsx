'use client';

import * as React from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import type { NotificationItem } from '@/lib/types';
import { formatDateTime } from '@/lib/utils';

export function NotificationBell() {
  const [open, setOpen] = React.useState(false);
  const [items, setItems] = React.useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const ref = React.useRef<HTMLDivElement>(null);

  const loadNotifications = React.useCallback(async () => {
    try {
      const res = await apiRequest<{
        data: NotificationItem[];
        unreadCount: number;
      }>('/notifications?limit=10');
      setItems(res.data ?? []);
      setUnreadCount(res.unreadCount ?? 0);
    } catch {
      // Ignore silent polling errors
    }
  }, []);

  React.useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  React.useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const markRead = async (id: string) => {
    try {
      await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
      setItems((prev) =>
        prev.map((item) => (item._id === id ? { ...item, isRead: true } : item))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // Ignore
    }
  };

  const markAllRead = async () => {
    try {
      await apiRequest('/notifications/read-all', { method: 'PATCH' });
      setItems((prev) => prev.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          if (!open) loadNotifications();
        }}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-ink-muted hover:bg-sage hover:text-ink transition-colors cursor-pointer"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-line bg-white shadow-xl z-50 overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h3 className="font-heading text-sm font-semibold text-ink">
              Notifications
            </h3>
            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-forest hover:text-emerald cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            ) : null}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-line">
            {items.length === 0 ? (
              <p className="p-6 text-center text-sm text-ink-muted">
                No notifications yet.
              </p>
            ) : (
              items.map((item) => (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => (!item.isRead ? markRead(item._id) : undefined)}
                  className={`w-full px-4 py-3 text-left transition-colors hover:bg-sage/50 cursor-pointer ${
                    item.isRead ? 'bg-white' : 'bg-mint/25'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-ink">{item.title}</p>
                    {!item.isRead ? (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald" />
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-xs text-ink-muted">{item.message}</p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {formatDateTime(item.createdAt)}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
