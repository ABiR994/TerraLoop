'use client';

import * as React from 'react';
import { Edit2, Plus, Search, Trash2 } from 'lucide-react';
import { ImageUpload } from '@/components/dashboard/image-upload';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { apiRequest } from '@/lib/api-client';
import type { PaginatedResponse, WasteCategory } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';

const EMPTY_FORM = {
  name: '',
  description: '',
  examples: '',
  imageUrl: '',
  pricePerKg: '20',
  isActive: true,
};

export default function AdminCategoriesPage() {
  const toast = useToast();
  const [categories, setCategories] = React.useState<WasteCategory[]>([]);
  const [pagination, setPagination] = React.useState({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
  });
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState('');
  const [loading, setLoading] = React.useState(true);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<WasteCategory | null>(null);
  const [form, setForm] = React.useState(EMPTY_FORM);
  const [saving, setSaving] = React.useState(false);

  const [deleting, setDeleting] = React.useState<WasteCategory | null>(null);
  const [deleteBusy, setDeleteBusy] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: '12' });
      if (search.trim()) qs.set('search', search.trim());
      const res = await apiRequest<PaginatedResponse<WasteCategory>>(
        `/categories/admin/all?${qs.toString()}`
      );
      setCategories(res.data ?? []);
      setPagination(res.pagination);
    } catch {
      setCategories([]);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  React.useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (cat: WasteCategory) => {
    setEditing(cat);
    setForm({
      name: cat.name,
      description: cat.description,
      examples: (cat.examples ?? []).join(', '),
      imageUrl: cat.imageUrl,
      pricePerKg: String(cat.pricePerKg),
      isActive: cat.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.imageUrl.trim()) {
      toast.error('Please upload a category image or provide an image URL.');
      return;
    }
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      examples: form.examples
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      imageUrl: form.imageUrl.trim(),
      pricePerKg: Number(form.pricePerKg),
      isActive: form.isActive,
    };

    try {
      if (editing) {
        await apiRequest(`/categories/${editing._id}`, { method: 'PATCH', body: payload });
        toast.success('Category updated.');
      } else {
        await apiRequest('/categories', { method: 'POST', body: payload });
        toast.success('Category created.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save category.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      const res = await apiRequest<{ message?: string }>(`/categories/${deleting._id}`, {
        method: 'DELETE',
      });
      toast.success(res.message ?? 'Done.');
      setDeleting(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete category.');
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-heading text-2xl font-bold text-ink">Manage Waste Categories</h2>
          <p className="text-sm text-ink-muted">
            Active categories power the public website, services page, and pickup requests.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Category
        </Button>
      </div>

      <Card className="p-4">
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search categories…"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            className="pl-9"
          />
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead>Price / kg</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((cat) => (
                  <TableRow key={cat._id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <img
                          src={cat.imageUrl}
                          alt={cat.name}
                          className="h-10 w-14 rounded-lg object-cover bg-sage shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-ink">{cat.name}</p>
                          <p className="max-w-md truncate text-xs text-ink-muted">
                            {cat.description}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">{formatCurrency(cat.pricePerKg)}</TableCell>
                    <TableCell>
                      <Badge variant={cat.isActive ? 'success' : 'neutral'}>
                        {cat.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => openEdit(cat)}>
                          <Edit2 className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600"
                          onClick={() => setDeleting(cat)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Waste Category' : 'Add Waste Category'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Category Name *</Label>
            <Input
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Description *</Label>
            <Textarea
              required
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Examples (comma-separated)</Label>
            <Input
              placeholder="PET bottles, HDPE jugs, containers"
              value={form.examples}
              onChange={(e) => setForm((f) => ({ ...f, examples: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Category Image *</Label>
            <ImageUpload
              folder="categories"
              value={form.imageUrl}
              onChange={(url) => setForm((f) => ({ ...f, imageUrl: url }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Price per kg (BDT) *</Label>
              <Input
                type="number"
                min="0"
                step="0.5"
                required
                value={form.pricePerKg}
                onChange={(e) => setForm((f) => ({ ...f, pricePerKg: e.target.value }))}
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm font-medium text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                  className="h-4 w-4 rounded border-line accent-emerald"
                />
                Active category
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Update Category' : 'Create Category'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title={`Remove "${deleting?.name}"?`}
        description="Unused categories are permanently deleted. Categories referenced in existing requests are safely deactivated instead."
        confirmLabel="Confirm"
        destructive
        loading={deleteBusy}
      />
    </div>
  );
}
