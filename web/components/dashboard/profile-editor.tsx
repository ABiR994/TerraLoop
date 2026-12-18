'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Save } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import type { AuthUser } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { ImageUpload } from '@/components/dashboard/image-upload';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required.'),
  phone: z.string().trim().max(25).optional(),
  address: z.string().trim().max(300).optional(),
  image: z.string().optional(),
});

type ProfileValues = z.infer<typeof profileSchema>;

export function ProfileEditor() {
  const toast = useToast();
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [loading, setLoading] = React.useState(true);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
  });

  React.useEffect(() => {
    apiRequest<{ data: AuthUser }>('/users/me')
      .then((res) => {
        setUser(res.data);
        reset({
          name: res.data.name ?? '',
          phone: res.data.phone ?? '',
          address: res.data.address ?? '',
          image: res.data.image ?? '',
        });
      })
      .catch((err) => {
        toast.error(err instanceof Error ? err.message : 'Failed to load profile.');
      })
      .finally(() => setLoading(false));
  }, [reset, toast]);

  const onSubmit = async (values: ProfileValues) => {
    try {
      const res = await apiRequest<{ data: AuthUser }>('/users/me', {
        method: 'PATCH',
        body: {
          name: values.name,
          phone: values.phone ?? '',
          address: values.address ?? '',
          image: values.image || '',
        },
      });
      setUser(res.data);
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update profile.');
    }
  };

  if (loading) {
    return (
      <Card className="max-w-2xl">
        <CardHeader>
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-64 mt-2" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Profile Information</CardTitle>
        <CardDescription>
          Update your contact details and profile photo. Email address and role are managed
          by the platform.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div className="space-y-2">
            <Label>Profile Photo (Optional)</Label>
            <ImageUpload
              folder="profiles"
              label="Upload photo"
              value={watch('image')}
              onChange={(url) => setValue('image', url, { shouldDirty: true })}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="name">Full Name</Label>
              <Input id="name" {...register('name')} />
              {errors.name ? (
                <p className="text-xs text-red-600">{errors.name.message}</p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone Number</Label>
              <Input id="phone" {...register('phone')} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email Address</Label>
              <Input id="email" value={user?.email ?? ''} disabled />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="role">Account Role</Label>
              <Input id="role" value={user?.role ?? ''} disabled />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="address">Default Address</Label>
            <Input
              id="address"
              placeholder="House, road, block, city"
              {...register('address')}
            />
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" loading={isSubmitting}>
              <Save className="h-4 w-4" />
              Save Changes
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
