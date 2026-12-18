import { ProfileEditor } from '@/components/dashboard/profile-editor';

export default function AdminProfilePage() {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-heading text-2xl font-bold text-ink">Admin Profile</h2>
        <p className="text-sm text-ink-muted">Update your administrator contact information.</p>
      </div>
      <ProfileEditor />
    </div>
  );
}
