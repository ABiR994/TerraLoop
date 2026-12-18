'use client';

import * as React from 'react';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import { apiRequest } from '@/lib/api-client';
import type { RecyclingCenter } from '@/lib/types';

export default function AdminCentersPage() {
  const toast = useToast();
  const [centers, setCenters] = React.useState<RecyclingCenter[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<RecyclingCenter | null>(null);
  const [form, setForm] = React.useState({
    name: '',
    address: '',
    city: '',
    acceptedCategories: '',
    isActive: true,
  });
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState<RecyclingCenter | null>(null);
  const [deleteBusy, setDeleteBusy] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ data: RecyclingCenter[] }>('/recycling/centers/admin/all');
      setCenters(res.data ?? []);
    } catch {
      setCenters([]);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', address: '', city: '', acceptedCategories: '', isActive: true });
    setModalOpen(true);
  };

  const openEdit = (c: RecyclingCenter) => {
    setEditing(c);
    setForm({
      name: c.name,
      address: c.address,
      city: c.city,
      acceptedCategories: (c.acceptedCategories ?? []).join(', '),
      isActive: c.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      acceptedCategories: form.acceptedCategories.split(',').map((s) => s.trim()).filter(Boolean),
      isActive: form.isActive,
    };
    try {
      if (editing) {
        await apiRequest(`/recycling/centers/${editing._id}`, { method: 'PATCH', body: payload });
        toast.success('Recycling center updated.');
      } else {
        await apiRequest('/recycling/centers', { method: 'POST', body: payload });
        toast.success('Recycling center created.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save center.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await apiRequest(`/recycling/centers/${deleting._id}`, { method: 'DELETE' });
      toast.success('Updated recycling centers.');
      setDeleting(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove center.');
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-heading text-2xl font-bold text-ink">Recycling Centers</h2>
          <p className="text-sm text-ink-muted">
            Active facilities available to operators when recording waste sorting outcomes.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Center
        </Button>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>City</TableHead>
                <TableHead>Address</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {centers.map((c) => (
                <TableRow key={c._id}>
                  <TableCell className="font-semibold">{c.name}</TableCell>
                  <TableCell>{c.city}</TableCell>
                  <TableCell className="text-ink-muted text-xs">{c.address}</TableCell>
                  <TableCell>
                    <Badge variant={c.isActive ? 'success' : 'neutral'}>
                      {c.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => openEdit(c)}>
                        <Edit2 className="h-3.5 w-3.5" /> Edit
                      </Button>
                      <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setDeleting(c)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Center' : 'Add Recycling Center'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Center Name *</Label>
            <Input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label>Address *</Label>
            <Input required value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label>City *</Label>
            <Input required value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label>Accepted Categories (comma-separated)</Label>
            <Input value={form.acceptedCategories} onChange={(e) => setForm((f) => ({ ...f, acceptedCategories: e.target.value }))} />
          </div>
          <label className="flex items-center gap-2 text-sm font-medium text-ink cursor-pointer">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} className="h-4 w-4 accent-emerald" />
            Active facility
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing ? 'Update' : 'Create'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title={`Remove "${deleting?.name}"?`}
        description="Unused centers are deleted; centers with recycling records are deactivated."
        confirmLabel="Confirm"
        destructive
        loading={deleteBusy}
      />
    </div>
  );
}
