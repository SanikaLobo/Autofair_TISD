'use client';

// Passenger sign-in for the demo app: phone number, then (first time only) a name. No OTP step.
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { useAuthStore } from '@/store';
import { useToast } from '@/components/shared/Toast';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher';
import { authApi } from '@/lib/api';

export default function UserLoginPage() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { setUser } = useAuthStore();
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [askName, setAskName] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authApi.phone({ proof: `dev:${phone}:123456`, name: askName ? name.trim() : undefined, language: i18n.language.slice(0, 2) });
      if (res.data.needsName) { setAskName(true); return; }
      setUser(res.data.user);
      const next = new URLSearchParams(window.location.search).get('next');
      router.replace(next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard');
    } catch (err: any) {
      toast.error(t('common.error'), err.message || '');
    } finally {
      setBusy(false);
    }
  };

  const valid = /^[6-9]\d{9}$/.test(phone) && (!askName || name.trim().length >= 2);

  return (
    <div className="min-h-screen bg-primary flex flex-col">
      <div className="px-5 pt-[calc(env(safe-area-inset-top,0px)+16px)] flex justify-end"><LanguageSwitcher compact /></div>

      {/* Kaali-peeli: the auto's yellow roof over its black body */}
      <div className="flex-1 flex flex-col justify-end px-5 pb-8">
        <svg width="96" height="64" viewBox="0 0 96 64" aria-hidden="true">
          {/* side view: canopy sweeping down to the front, open side, one front wheel */}
          <path d="M14 46 V22 Q14 8 30 8 H56 Q66 8 70 18 L80 40 Q82 46 76 46 Z" fill="#000" />
          <path d="M22 22 Q22 15 30 15 H44 V32 H22 Z" fill="#FFC800" />
          <path d="M50 15 H58 Q63 15 65 21 L71 34 H50 Z" fill="#FFC800" />
          <rect x="10" y="40" width="72" height="8" rx="4" fill="#000" />
          <circle cx="26" cy="52" r="9" fill="#000" /><circle cx="26" cy="52" r="3.5" fill="#FFC800" />
          <circle cx="74" cy="52" r="9" fill="#000" /><circle cx="74" cy="52" r="3.5" fill="#FFC800" />
        </svg>
        <h1 className="wide text-[52px] leading-[0.95] mt-4">AutoFair</h1>
        <p className="text-lg mt-2 max-w-[18rem]">{t('login2.tagline')}</p>
      </div>

      <form onSubmit={submit} className="bg-black text-white rounded-t-[28px] px-5 pt-6 pb-[calc(env(safe-area-inset-bottom,0px)+24px)] space-y-4">
        <label className="flex items-center gap-3 h-14 px-4 rounded-2xl bg-white/10">
          <span className="font-semibold text-white/70">+91</span>
          <input value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} inputMode="numeric" autoComplete="tel-national"
            placeholder={t('login2.phone')} aria-label={t('auth.phone')} className="flex-1 min-w-0 bg-transparent outline-none text-lg tracking-wide placeholder:text-white/40" autoFocus />
        </label>
        {askName && (
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder={t('auth.yourName')} aria-label={t('auth.yourName')}
            className="w-full h-14 px-4 rounded-2xl bg-white/10 outline-none text-lg placeholder:text-white/40" autoFocus />
        )}
        <button type="submit" disabled={!valid || busy} className="btn-primary w-full h-14 text-lg">
          {busy ? <span className="w-5 h-5 border-2 border-black border-t-transparent rounded-full animate-spin" /> : <>{t('auth.continue')} <ArrowRight className="w-5 h-5" /></>}
        </button>
        <p className="text-xs text-white/50 text-center">{t('login2.oneAccount')}</p>
      </form>
    </div>
  );
}
