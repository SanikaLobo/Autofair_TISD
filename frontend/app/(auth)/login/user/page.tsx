'use client';

// Passenger sign-in: phone number → OTP → (first time only) name. One account per phone number.
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Phone, KeyRound, User, ArrowRight } from 'lucide-react';
import { useAuthStore } from '@/store';
import { useToast } from '@/components/shared/Toast';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher';
import { authApi } from '@/lib/api';
import { sendOtp, confirmOtp } from '@/lib/phoneAuth';
import { isNative } from '@/lib/native';

type Step = 'phone' | 'otp' | 'name';

export default function UserLoginPage() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { setUser } = useAuthStore();
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [proof, setProof] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    try { await job(); } catch (err: any) { toast.error(t('common.error'), err.message || ''); } finally { setBusy(false); }
  };

  const signIn = async (p: string, withName?: string) => {
    const res = await authApi.phone({ proof: p, name: withName, language: i18n.language.slice(0, 2) });
    if (res.data.needsName) { setProof(p); setStep('name'); return; }
    setUser(res.data.user);
    const next = new URLSearchParams(window.location.search).get('next');
    router.replace(next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard');
  };

  const onPhone = () => run(async () => {
    if (!/^[6-9]\d{9}$/.test(phone)) throw new Error('Enter a 10-digit mobile number');
    const autoProof = await sendOtp(phone); // Android sometimes verifies the number without the OTP
    if (autoProof) return signIn(autoProof);
    setStep('otp');
  });
  const onOtp = () => run(async () => signIn(await confirmOtp(phone, code)));
  const onName = () => run(async () => signIn(proof, name.trim()));

  const submit = (e: React.FormEvent) => { e.preventDefault(); ({ phone: onPhone, otp: onOtp, name: onName })[step](); };

  return (
    <div className="min-h-screen flex flex-col px-5 pt-[calc(1.5rem+env(safe-area-inset-top,0px))] pb-8 bg-background">
      <div className="flex justify-end"><LanguageSwitcher /></div>

      <motion.form onSubmit={submit} key={step} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md mx-auto mt-auto mb-auto space-y-6">
        <div>
          <span className="w-14 h-14 rounded-full bg-primary flex items-center justify-center font-semibold mb-6">AF</span>
          <h1 className="text-[30px] font-normal leading-tight">
            {step === 'phone' ? t('auth.userLogin') : step === 'otp' ? t('auth.otp') : t('auth.welcomeNew')}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {step === 'phone' && t('auth.phoneHint')}
            {step === 'otp' && `${t('auth.otpSentTo')} +91 ${phone}`}
          </p>
        </div>

        {step === 'phone' && (
          <label className="relative block">
            <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5" aria-hidden="true" />
            <span className="absolute left-11 top-1/2 -translate-y-1/2 font-medium">+91</span>
            <input value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              className="field pl-[4.5rem] text-lg tracking-wide" inputMode="numeric" autoComplete="tel-national"
              placeholder="98765 43210" aria-label={t('auth.phone')} autoFocus />
          </label>
        )}

        {step === 'otp' && (
          <label className="relative block">
            <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5" aria-hidden="true" />
            <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="field pl-12 text-lg tracking-[0.5em]" inputMode="numeric" autoComplete="one-time-code"
              placeholder="••••••" aria-label={t('auth.otp')} autoFocus />
          </label>
        )}

        {step === 'name' && (
          <label className="relative block">
            <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5" aria-hidden="true" />
            <input value={name} onChange={(e) => setName(e.target.value)} className="field pl-12 text-lg"
              autoComplete="name" placeholder={t('auth.yourName')} aria-label={t('auth.yourName')} autoFocus />
          </label>
        )}

        <button type="submit" className="btn-primary w-full h-14 text-lg font-semibold"
          disabled={busy || (step === 'phone' ? phone.length !== 10 : step === 'otp' ? code.length !== 6 : name.trim().length < 2)}>
          {busy ? <span className="w-5 h-5 border-2 border-foreground border-t-transparent rounded-full animate-spin" />
            : <>{step === 'phone' ? t('auth.sendOtp') : step === 'otp' ? t('auth.verifyOtp') : t('auth.continue')} <ArrowRight className="w-5 h-5" /></>}
        </button>

        {step === 'otp' && (
          <div className="flex justify-between text-sm">
            <button type="button" onClick={() => { setCode(''); setStep('phone'); }} className="underline underline-offset-4">{t('auth.changeNumber')}</button>
            <button type="button" onClick={onPhone} disabled={busy} className="underline underline-offset-4">{t('auth.resendOtp')}</button>
          </div>
        )}
        {step === 'otp' && !isNative() && <p className="text-xs text-muted-foreground text-center">{t('auth.devOtp')}</p>}
      </motion.form>
    </div>
  );
}
