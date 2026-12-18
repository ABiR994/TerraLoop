import { ProfileEditor } from '@/components/dashboard/profile-editor';

export default function OperatorProfilePage() {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-heading text-2xl font-bold text-ink">Operator Profile</h2>
        <p className="text-sm text-ink-muted">Update your contact details and profile photo.</p>
      </div>
      <ProfileEditor />
    </div>
  );
}
