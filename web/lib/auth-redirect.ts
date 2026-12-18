import type { UserRole } from '@/lib/types';

export function getDashboardPathForRole(role?: UserRole | string | null): string {
  switch (role) {
    case 'ADMIN':
      return '/admin/dashboard';
    case 'OPERATOR':
      return '/operator/dashboard';
    default:
      return '/dashboard';
  }
}

export function getProfilePathForRole(role?: UserRole | string | null): string {
  switch (role) {
    case 'ADMIN':
      return '/admin/profile';
    case 'OPERATOR':
      return '/operator/profile';
    default:
      return '/dashboard/profile';
  }
}
