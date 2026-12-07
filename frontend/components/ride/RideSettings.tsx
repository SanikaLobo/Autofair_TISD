'use client';

// Profile switches: automatic ride detection and the SOS gestures used during rides.
import React, { useEffect, useState } from 'react';
import { Car, Vibrate } from '@/components/icons';
import { useTranslation } from 'react-i18next';
import { AutoFairNative } from '@/lib/autofairNative';
import { isNative } from '@/lib/native';
import { useRideStore } from '@/store';

function Toggle({ on, onChange, label, hint, Icon }: { on: boolean; onChange: (v: boolean) => void; label: string; hint: string; Icon: typeof Car }) {
  return (
    <label className="flex items-start gap-3 py-3 cursor-pointer">
      <Icon className="w-5 h-5 mt-0.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span className="flex-1 min-w-0">
        <span className="block font-medium">{label}</span>
        <span className="block text-xs text-muted-foreground mt-0.5">{hint}</span>
      </span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} className="sr-only peer" />
      <span className="w-12 h-7 rounded-full bg-muted peer-checked:bg-success relative transition-colors shrink-0 after:absolute after:top-1 after:left-1 after:w-5 after:h-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" aria-hidden="true" />
    </label>
  );
}

export function RideSettings() {
  const { t } = useTranslation();
  const { gestures, setGestures } = useRideStore();
  const [auto, setAuto] = useState(false);

  useEffect(() => {
    if (isNative()) AutoFairNative.getAutoDetect().then((r) => setAuto(r.enabled)).catch(() => {});
  }, []);

  const changeAuto = async (on: boolean) => {
    setAuto(on);
    if (isNative()) setAuto((await AutoFairNative.setAutoDetect({ enabled: on }).catch(() => ({ enabled: false }))).enabled);
  };

  return (
    <div className="card p-6">
      <h3 className="section-label">{t('ride.settings')}</h3>
      <div className="divide-y divide-line">
        <Toggle on={auto} onChange={changeAuto} Icon={Car} label={t('ride.autoDetect')} hint={t('ride.autoDetectHint')} />
        <Toggle on={gestures} onChange={setGestures} Icon={Vibrate} label={t('ride.gestures')} hint={t('ride.gesturesHint')} />
      </div>
    </div>
  );
}
