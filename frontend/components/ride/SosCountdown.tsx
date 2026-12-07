'use client';

// Shake 3× or power button 5× during a ride opens this: 5 seconds to cancel, then the SOS goes out.
// Stops a pocket bump from alerting everyone, but still needs no tapping in a real emergency.
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/store';
import { fireSos } from '@/lib/sos';
import { useToast } from '@/components/shared/Toast';

const SECONDS = 5;

/** Opens the countdown from anywhere in the app (the native side uses the "appAction" event). */
export const startSosCountdown = () => window.dispatchEvent(new Event('autofair:sos'));

export function SosCountdown() {
  const { t } = useTranslation();
  const toast = useToast();
  const { user } = useAuthStore();
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const open = () => setLeft((l) => (l === null ? SECONDS : l));
    window.addEventListener('autofair:sos', open);
    return () => window.removeEventListener('autofair:sos', open);
  }, []);

  useEffect(() => {
    if (left === null) return;
    if (left > 0) {
      navigator.vibrate?.(200);
      const id = window.setTimeout(() => setLeft(left - 1), 1000);
      return () => window.clearTimeout(id);
    }
    setLeft(null);
    if (!user) return;
    fireSos(user, 'unsafe')
      .then(({ offline, texted }) => offline
        ? toast.error(t('nav.sos'), t('sos.savedOffline'))
        : toast.success(t('nav.sos'), texted ? t('sos.sentWithContacts', { count: texted }) : t('sos.sentNoContacts')))
      .catch(() => toast.error(t('common.error'), t('sos.failed')));
  }, [left, user, t, toast]);

  if (left === null || typeof document === 'undefined') return null;
  return createPortal(
    <div className="fixed inset-0 z-[300] bg-danger text-white flex flex-col items-center justify-center gap-8 px-6 text-center" role="alertdialog" aria-labelledby="sos-count-title">
      <h2 id="sos-count-title" className="text-2xl font-semibold">{t('sos.countdownTitle')}</h2>
      <p className="text-[120px] font-semibold leading-none tabular-nums" aria-live="assertive">{left}</p>
      <p className="opacity-90 max-w-xs">{t('sos.countdownHint')}</p>
      <button onClick={() => setLeft(null)} className="w-full max-w-xs h-16 rounded-full bg-white text-danger text-xl font-semibold active:scale-95 transition-transform">
        {t('common.cancel')}
      </button>
    </div>,
    document.body
  );
}
