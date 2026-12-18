import Link from 'next/link';
import Image from 'next/image';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  variant?: 'light' | 'dark' | 'mark';
  href?: string;
  className?: string;
}

export function BrandLogo({
  variant = 'light',
  href = '/',
  className,
}: BrandLogoProps) {
  const src =
    variant === 'dark'
      ? '/brand/terraloop-logo-dark.svg'
      : variant === 'mark'
        ? '/brand/terraloop-mark.svg'
        : '/brand/terraloop-logo.svg';

  const img = (
    <Image
      src={src}
      alt="TerraLoop"
      width={variant === 'mark' ? 36 : 156}
      height={36}
      className={cn(variant === 'mark' ? 'h-9 w-9' : 'h-9 w-auto', className)}
      priority
    />
  );

  if (!href) return img;
  return (
    <Link href={href} className="inline-flex items-center shrink-0">
      {img}
    </Link>
  );
}
