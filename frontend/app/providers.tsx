'use client';

import React, { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from '@/store';
import { ToastContainer } from '@/components/shared/Toast';
import '@/lib/i18n'; // Initialize i18n client-side
import { authApi, type ApiError } from '@/lib/api';
import { loadToken, clearToken } from '@/lib/authToken';
import { setupNative } from '@/lib/native';
import { flushSosQueue } from '@/lib/sosQueue';
import { useToast } from '@/components/shared/Toast';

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
  const { user, authChecked, setUser, setLoading, setAuthChecked, logout } = useAuthStore();
  const toast = useToast();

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

  // SOS alerts saved while offline: send them once signed in, and again whenever the network returns.
  // Waits for the startup check, so the saved token is loaded before any request is made.
  useEffect(() => {
    if (!authChecked || !user) return;
    const flush = () =>
      flushSosQueue().then((n) => {
        if (n > 0) toast.success('SOS', `${n} saved SOS alert${n > 1 ? 's were' : ' was'} sent.`);
      });
    // Retry when the network returns, when the app comes back to the front, and every 30 s
    // (an empty queue costs nothing: no request is made)
    const onVisible = () => document.visibilityState === 'visible' && flush();
    flush();
    window.addEventListener('online', flush);
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(flush, 30_000);
    return () => {
      window.removeEventListener('online', flush);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, [authChecked, user?._id]);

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
