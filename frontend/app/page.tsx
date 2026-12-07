'use client';

// No landing screen: the phone app opens straight on the passenger side,
// and the website only hosts the RTO admin panel.
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store';
import { IS_MOBILE_BUILD } from '@/lib/platform';

export default function Start() {
  const router = useRouter();
  const { user, authChecked } = useAuthStore();

  useEffect(() => {
    if (!IS_MOBILE_BUILD) return router.replace(user?.role === 'admin' ? '/admin' : '/login/admin');
    if (authChecked) router.replace(user ? '/dashboard' : '/login/user');
  }, [user, authChecked, router]);

  return <div className="min-h-screen bg-background" />;
}
