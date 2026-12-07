'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Mail, Lock, LogIn, ArrowLeft, ShieldAlert } from '@/components/icons';
import { useAuthStore } from '@/store';
import { useToast } from '@/components/shared/Toast';
import { authApi } from '@/lib/api';

export default function AdminLoginPage() {
  const router = useRouter();
  const toast = useToast();
  const { setUser } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error('Validation Error', 'Please fill in all fields');
      return;
    }

    setIsLoading(true);
    try {
      // MongoDB backend — no Supabase, no rate limits, no email confirmation
      const data = await authApi.login({ email, password });
      if (data.success) {
        if (data.data.user.role !== 'admin') {
          toast.error('Access Denied', 'You do not have administrator privileges.');
          setIsLoading(false);
          return;
        }
        setUser(data.data.user);
        toast.success('Admin Authenticated', 'Secure connection established.');
        router.push('/admin');
      }
    } catch (err: any) {
      toast.error('Login Failed', err.message || 'Invalid credentials');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 relative bg-background">
      <div className="absolute inset-0 opacity-50 pointer-events-none" />

      <Link href="/" className="absolute top-6 left-6 md:top-8 md:left-8 inline-flex items-center gap-2 font-semibold hover:underline z-50">
        <ArrowLeft className="w-4 h-4" /> Back to Role Selection
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md relative z-10"
      >
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-danger rounded-2xl mb-6">
            <ShieldAlert className="w-8 h-8 text-white" />
          </div>
          <h1 className="font-display text-3xl font-semibold mb-2 text-danger">Admin Portal</h1>
          <p className="text-sm text-muted-foreground">
            Authorized Personnel Only
          </p>
        </div>

        <div className="card p-8 border-danger">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <label className="section-label">Admin Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-foreground" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="field pl-11 focus:shadow-soft focus:border-danger"
                  placeholder="admin@autofair.in"
                  required
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="section-label">Secure Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-foreground" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="field pl-11 focus:shadow-soft focus:border-danger"
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="btn-danger w-full h-14 text-lg mt-4"
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <div className="w-5 h-5 border border-white border-t-transparent rounded-full animate-spin" />
                  AUTHENTICATING...
                </span>
              ) : (
                <>
                  <LogIn className="w-6 h-6 mr-2" />
                  Secure Login
                </>
              )}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
