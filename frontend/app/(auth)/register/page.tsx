'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { User, Mail, Lock, Phone, UserPlus, ArrowLeft } from 'lucide-react';
import { useAuthStore } from '@/store';
import { useToast } from '@/components/shared/Toast';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher';
import { authApi } from '@/lib/api';

export default function RegisterPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { setUser } = useAuthStore();
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.password) {
      toast.error(t('common.error'), 'Name, email and password are required');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      toast.error(t('common.error'), 'Passwords do not match');
      return;
    }
    if (formData.password.length < 8) {
      toast.error(t('common.error'), 'Password must be at least 8 characters');
      return;
    }

    setIsLoading(true);
    try {
      // Primary: MongoDB backend (no email confirmation required)
      const data = await authApi.register({
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        password: formData.password,
      });

      if (data.success) {
        setUser(data.data.user);
        toast.success(t('auth.register'), 'Welcome to AutoFair!');

        router.push('/dashboard');
      }
    } catch (err: any) {
      toast.error(t('common.error'), err.message || 'Could not create account. Try a different email.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 relative bg-background">
      <div className="absolute inset-0 bg-grid-pattern opacity-50 pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md relative z-10"
      >
        <div className="flex justify-between items-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2 font-bold hover:underline">
            <ArrowLeft className="w-4 h-4" /> {t('common.back')}
          </Link>
          <LanguageSwitcher />
        </div>

        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-success border-[3px] border-black shadow-neo rounded-lg mb-6">
            <span className="text-black font-display font-bold text-2xl">AF</span>
          </div>
          <h1 className="font-display text-3xl font-black mb-2 uppercase">{t('auth.register')}</h1>
          <p className="text-muted-foreground font-bold bg-white inline-block px-3 py-1 border-2 border-black shadow-neo-sm">
            {t('home.subtitle')}
          </p>
        </div>

        <div className="neo-card p-8 bg-white border-[3px] border-black shadow-[6px_6px_0px_0px_#000]">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label className="section-label">{t('auth.name')} *</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-black" />
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  className="input-neo pl-11"
                  placeholder="Your full name"
                  required
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="section-label">{t('auth.email')} *</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-black" />
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="input-neo pl-11"
                  placeholder="you@example.com"
                  required
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="section-label">{t('auth.phone')}</label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-black" />
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  className="input-neo pl-11"
                  placeholder="10-digit mobile number"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="section-label">{t('auth.password')} *</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-black" />
                  <input
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    className="input-neo pl-11"
                    placeholder="Min 8 characters"
                    required
                    minLength={8}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="section-label">{t('common.confirm')} *</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-black" />
                  <input
                    type="password"
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    className="input-neo pl-11"
                    placeholder="••••••••"
                    required
                    minLength={6}
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="btn-success w-full h-14 text-lg mt-4 uppercase font-bold"
            >
              {isLoading ? (
                t('common.loading')
              ) : (
                <>
                  <UserPlus className="w-6 h-6 mr-2" />
                  Create Account
                </>
              )}
            </button>
          </form>

          <div className="mt-8 text-center border-t-[3px] border-black pt-6">
            <span className="font-bold text-muted-foreground">{t('auth.login')} </span>
            <Link href="/login/user" className="font-black text-primary hover:underline uppercase tracking-wide">
              {t('auth.loginButton')}
            </Link>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
