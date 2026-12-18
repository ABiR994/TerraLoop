import { ProfileEditor } from '@/components/dashboard/profile-editor';

export default function CustomerProfilePage() {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-heading text-2xl font-bold text-ink">My Profile</h2>
        <p className="text-sm text-ink-muted">
          Manage your personal details and default pickup address.
        </p>
      </div>
      <ProfileEditor />
    </div>
  );
}
