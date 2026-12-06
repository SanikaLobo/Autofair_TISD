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
  const open = isPublic(pathname);
  // Account pages wait for the startup check even when a user is remembered: the saved login token
  // loads asynchronously, and a request sent before it would get a 401 and sign the passenger out.
  const allowed = open || (authChecked && !!user);

  useEffect(() => {
    if (authChecked && !open && !user) {
      router.replace(`/login/user?next=${encodeURIComponent(pathname)}`);
    }
  }, [authChecked, open, user, pathname, router]);

  if (allowed) return <>{children}</>;

  // Waiting for the startup session check, or about to redirect
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-live="polite">
      <div className="w-8 h-8 border-4 border-muted border-t-foreground rounded-full animate-spin" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
