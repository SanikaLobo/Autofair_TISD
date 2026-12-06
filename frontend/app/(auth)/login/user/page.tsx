'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Mail, Lock, LogIn, ArrowLeft } from 'lucide-react';
import { useAuthStore } from '@/store';
import { useToast } from '@/components/shared/Toast';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher';
import { authApi } from '@/lib/api';

export default function UserLoginPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { setUser } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error(t('common.error'), 'Email and password are required');
      return;
    }

    setIsLoading(true);
    try {
      // Use MongoDB backend directly — fast, no email confirmation, no rate limits
      const data = await authApi.login({ email, password });
      if (data.success) {
        if (data.data.user.role === 'admin') {
          toast.error(t('common.error'), 'Admins must log in through the admin portal.');
          setIsLoading(false);
          return;
        }
        setUser(data.data.user);
        toast.success('Welcome back!', `Hi ${data.data.user.name}!`);
        // Return to the page the guard sent us from (same-app paths only)
        const next = new URLSearchParams(window.location.search).get('next');
        router.push(next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard');
      }
    } catch (err: any) {
      const msg = err.message || '';
      if (msg.toLowerCase().includes('invalid')) {
        toast.error('Login Failed', 'Incorrect email or password. Please try again.');
      } else {
        toast.error('Login Failed', msg || 'Could not connect to server. Is the backend running?');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 relative bg-background">
      <div className="absolute inset-0 opacity-50 pointer-events-none" />

      <div className="absolute top-6 left-0 w-full px-6 md:px-8 md:top-8 flex justify-between items-center z-50">
        <Link href="/" className="inline-flex items-center gap-2 font-semibold hover:underline">
          <ArrowLeft className="w-4 h-4" /> {t('common.back')}
        </Link>
        <LanguageSwitcher />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md relative z-10"
      >
        <div className="text-center mb-8">
          <h1 className="text-[28px] font-normal leading-tight mb-2">{t('auth.userLogin')}</h1>
          <p className="text-sm text-muted-foreground">
            {t('auth.login')}
          </p>
        </div>

        <div className="card p-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <label className="section-label">{t('auth.email')}</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-foreground" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="field pl-11"
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="section-label">{t('auth.password')}</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-foreground" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="field pl-11"
                  placeholder="Min 8 characters"
                  required
                  autoComplete="current-password"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full h-14 text-lg mt-4 font-semibold"
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <div className="w-5 h-5 border border-line border-t-transparent rounded-full animate-spin" />
                  Logging in...
                </span>
              ) : (
                <>
                  <LogIn className="w-6 h-6 mr-2" />
                  {t('auth.loginButton')}
                </>
              )}
            </button>
          </form>

          <div className="mt-8 text-center border-t border-line pt-6">
            <span className="font-semibold text-muted-foreground">{t('auth.noAccount')} </span>
            <Link href="/register" className="font-semibold text-foreground underline underline-offset-4">
              {t('auth.register')}
            </Link>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
