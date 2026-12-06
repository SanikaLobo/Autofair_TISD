'use client';

import React, { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from '@/store';
import { ToastContainer } from '@/components/shared/Toast';
import '@/lib/i18n'; // Initialize i18n client-side
import { authApi, type ApiError } from '@/lib/api';
import { loadToken, clearToken } from '@/lib/authToken';
import { setupNative } from '@/lib/native';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Checks the saved session once at startup.
// - valid session (cookie on web, stored token on mobile): refresh the user from the server
// - 401: clear the saved user and token, so the guard sends the passenger to login
// - offline: keep the saved user, so the app still opens without a connection
function AuthInitializer({ children }: { children: React.ReactNode }) {
  const { setUser, setLoading, setAuthChecked, logout } = useAuthStore();

  useEffect(() => {
    const restore = async () => {
      setLoading(true);
      await setupNative();
      await loadToken();
      try {
        const data = await authApi.getMe();
        if (data.success && data.data?.user) setUser(data.data.user);
      } catch (err) {
        if ((err as ApiError).status === 401) {
          await clearToken();
          logout();
        }
      } finally {
        setLoading(false);
        setAuthChecked(true);
      }
    };
    restore();

    // Any 401 later on (expired token, deactivated account) ends the session
    const onUnauthorized = () => {
      clearToken();
      logout();
    };
    window.addEventListener('auth:unauthorized', onUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', onUnauthorized);
  }, []);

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
