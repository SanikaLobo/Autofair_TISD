'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/store';

// Pages a guest can use without an account: estimate the fare, scan the meter, see the verdict.
const PUBLIC_PATHS = ['/fare', '/fare/verify', '/scan'];

const isPublic = (path: string) => PUBLIC_PATHS.includes(path.replace(/\/$/, '') || '/');

// Client-side guard (works in the static mobile build, which has no server to redirect).
// The server still checks every request; this only keeps guests out of pages that need an account.
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, authChecked } = useAuthStore();
  const allowed = isPublic(pathname) || !!user;

  useEffect(() => {
    if (authChecked && !allowed) {
      router.replace(`/login/user?next=${encodeURIComponent(pathname)}`);
    }
  }, [authChecked, allowed, pathname, router]);

  if (allowed) return <>{children}</>;

  // Waiting for the startup session check, or about to redirect
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-live="polite">
      <div className="w-8 h-8 border-4 border-black border-t-transparent rounded-full animate-spin" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
