'use client';

import React, { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from '@/store';
import { ToastContainer } from '@/components/shared/Toast';
import '@/lib/i18n'; // Initialize i18n client-side
import { authApi } from '@/lib/api';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function AuthInitializer({ children }: { children: React.ReactNode }) {
  const { user, setLoading } = useAuthStore();

  useEffect(() => {
    // If Zustand persist already has a user, trust it — no re-fetch needed
    // This is the key fix: no more hardcoded Arjun mock firing on every load
    if (user) {
      setLoading(false);
      return;
    }

    // If no persisted user, try to restore from backend JWT cookie
    const restore = async () => {
      setLoading(true);
      try {
        await authApi.getMe();
        // If getMe succeeds it means the cookie is valid
        // The interceptor won't return mock data anymore, so this is a real call
      } catch {
        // Not authenticated — user stays null, login page will show
      }
      setLoading(false);
    };

    restore();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return <>{children}</>;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthInitializer>
        {children}
        <ToastContainer />
      </AuthInitializer>
    </QueryClientProvider>
  );
}
