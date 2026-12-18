'use client';

import * as React from 'react';
import { Loader2, Trash2, UploadCloud } from 'lucide-react';
import { uploadImage } from '@/lib/api-client';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_MB = 5;

interface ImageUploadProps {
  value?: string | null;
  onChange: (url: string) => void;
  folder: 'categories' | 'profiles' | 'waste' | 'proofs';
  label?: string;
  allowUrlFallback?: boolean;
}

export function ImageUpload({
  value,
  onChange,
  folder,
  label = 'Upload image',
  allowUrlFallback = true,
}: ImageUploadProps) {
  const toast = useToast();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = React.useState(false);

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      toast.error('Only JPG, PNG, WebP, or GIF images are allowed.');
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      toast.error(`Image must be smaller than ${MAX_MB} MB.`);
      return;
    }

    setUploading(true);
    try {
      const uploaded = await uploadImage(file, folder);
      onChange(uploaded.url);
      toast.success('Image uploaded successfully.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Image upload failed.';
      toast.error(msg);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        {value ? (
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-line bg-sage">
            <img src={value} alt="Preview" className="h-full w-full object-cover" />
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handleFile}
            className="hidden"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UploadCloud className="h-4 w-4" />
            )}
            {uploading ? 'Uploading…' : label}
          </Button>
          {value ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-red-600"
              onClick={() => onChange('')}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </Button>
          ) : null}
        </div>
      </div>

      {allowUrlFallback ? (
        <Input
          type="url"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Or paste an image URL (https://…)"
        />
      ) : null}
    </div>
  );
}
