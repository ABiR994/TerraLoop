'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Leaf, Recycle } from 'lucide-react';
import { BrandLogo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/toast';
import { authClient, clearAuthTokenCache } from '@/lib/auth-client';

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
  email: z.string().trim().email('Enter a valid email address.'),
  phone: z
    .string()
    .trim()
    .min(7, 'Enter a valid phone number.')
    .max(20, 'Phone number is too long.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
});

type RegisterValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const toast = useToast();
  const [formError, setFormError] = React.useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterValues) => {
    setFormError(null);
    clearAuthTokenCache();

    const { error } = await authClient.signUp.email({
      name: values.name,
      email: values.email.toLowerCase(),
      password: values.password,
      // Custom field registered on the Better Auth server schema
      phone: values.phone,
    } as Parameters<typeof authClient.signUp.email>[0]);

    if (error) {
      const msg = error.message || 'Could not create your account.';
      setFormError(msg);
      toast.error(msg);
      return;
    }

    toast.success('Account created! Welcome to TerraLoop.');
    router.replace('/dashboard');
    router.refresh();
  };

  const handleGoogleSignIn = async () => {
    setFormError(null);
    setGoogleLoading(true);
    try {
      const { error } = await authClient.signIn.social({
        provider: 'google',
        callbackURL: '/auth/redirect',
      });
      if (error) {
        setFormError(error.message || 'Google sign-in is not configured yet.');
        toast.error(error.message || 'Google sign-in failed.');
      }
    } catch {
      setFormError('Google sign-in is currently unavailable.');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white">
      <div className="hidden lg:flex flex-col justify-between bg-forest p-12 text-white">
        <BrandLogo variant="dark" />
        <div className="max-w-md space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-green-200">
            <Recycle className="h-3.5 w-3.5" />
            Customer Registration
          </div>
          <h1 className="font-heading text-4xl font-bold leading-tight tracking-tight">
            Turn everyday waste into measurable impact.
          </h1>
          <p className="text-base text-green-100/85 leading-relaxed">
            Create your free customer account in seconds to schedule waste pickups,
            choose waste categories, pay transparently after weighing, and see how
            much gets recycled.
          </p>
          <div className="rounded-2xl border border-white/15 bg-white/10 p-5 text-sm text-green-50 flex items-start gap-3">
            <Leaf className="h-5 w-5 text-green-300 shrink-0 mt-0.5" />
            <p>
              Public sign-ups create Customer accounts only. Field Operator accounts
              are created and verified by TerraLoop administrators.
            </p>
          </div>
        </div>
        <p className="text-xs text-green-200/70">
          © {new Date().getFullYear()} TerraLoop. Smart Waste Collection &amp; Recycling.
        </p>
      </div>

      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <BrandLogo />
          </div>

          <h2 className="font-heading text-2xl font-bold tracking-tight text-ink">
            Create your account
          </h2>
          <p className="mt-1.5 text-sm text-ink-muted">
            Register as a customer to request doorstep waste collection.
          </p>

          {formError ? (
            <div className="mt-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {formError}
            </div>
          ) : null}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                placeholder="Rahim Ahmed"
                autoComplete="name"
                {...register('name')}
              />
              {errors.name ? (
                <p className="text-xs text-red-600">{errors.name.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">Email Address</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                {...register('email')}
              />
              {errors.email ? (
                <p className="text-xs text-red-600">{errors.email.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                type="tel"
                placeholder="01711-000000"
                autoComplete="tel"
                {...register('phone')}
              />
              {errors.phone ? (
                <p className="text-xs text-red-600">{errors.phone.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="Minimum 8 characters"
                autoComplete="new-password"
                {...register('password')}
              />
              {errors.password ? (
                <p className="text-xs text-red-600">{errors.password.message}</p>
              ) : null}
            </div>

            <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
              Create Account
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-line" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-2.5 text-ink-muted">Or sign up with</span>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full"
            onClick={handleGoogleSignIn}
            loading={googleLoading}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            Continue with Google
          </Button>

          <p className="mt-6 text-center text-sm text-ink-muted">
            Already have an account?{' '}
            <Link
              href="/login"
              className="font-semibold text-forest hover:text-emerald underline-offset-4 hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
