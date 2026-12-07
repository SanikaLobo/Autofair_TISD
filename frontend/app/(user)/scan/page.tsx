'use client';

// Check the meter: the camera reads it live (like scanning a UPI QR), or the passenger types it on a big keypad.
// Then confirm (+/- to fix), set the waiting time, and see the result.
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Minus, Plus, Delete } from '@/components/icons';
import { useTranslation } from 'react-i18next';
import { useFareStore, usePlan } from '@/store';
import { LiveScanner } from '@/components/scan/LiveScanner';

type Step = 'camera' | 'keypad' | 'confirm';

export default function ScanPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { setMeterReading, setMeterWaitingMinutes, estimatedFare } = useFareStore();
  const planWaiting = usePlan((s) => s.waiting);
  const [step, setStep] = useState<Step>('camera');
  const [value, setValue] = useState('');
  const [waiting, setWaiting] = useState(planWaiting);

  const press = (k: string) => setValue((v) => (k === 'del' ? v.slice(0, -1) : (v + k).replace(/^0+(?=\d)/, '').slice(0, 6)));
  const bump = (d: number) => setValue((v) => String(Math.max(0, Math.round((Number(v) || 0) + d))));

  const finish = () => {
    const v = Number(value);
    if (!v) return;
    setMeterReading(v);
    setMeterWaitingMinutes(waiting);
    router.push('/fare/verify');
  };

  if (step === 'camera') {
    return (
      <div className="space-y-3">
        <h1 className="text-[28px] leading-tight">{t('scan2.title')}</h1>
        <LiveScanner kind="meter" className="rounded-3xl h-[calc(100vh-15rem)] min-h-[380px]"
          onFound={(v) => { setValue(v); setStep('confirm'); }}
          onType={() => { setValue(''); setStep('keypad'); }} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-[28px] leading-tight">{step === 'confirm' ? t('scan2.isThisRight') : t('scan2.typeHint')}</h1>

      <div className="rounded-3xl bg-black text-white p-5">
        <p className="text-sm text-white/60">{t('scan2.meterShows')}</p>
        <div className="flex items-center justify-between gap-3 mt-1">
          {step === 'confirm' && <button onClick={() => bump(-1)} className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center shrink-0" aria-label="−1"><Minus className="w-5 h-5" /></button>}
          <p className="wide tabular text-[56px] leading-none font-bold text-primary flex-1 text-center">₹{value || '0'}</p>
          {step === 'confirm' && <button onClick={() => bump(1)} className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center shrink-0" aria-label="+1"><Plus className="w-5 h-5" /></button>}
        </div>
        {estimatedFare ? <p className="text-sm text-white/60 text-center mt-2">{t('scan2.fairWas', { fare: estimatedFare })}</p> : null}
      </div>

      {step === 'keypad' && (
        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'].map((k) => (
            <button key={k} onClick={() => press(k)} className="h-14 rounded-2xl bg-white text-2xl font-semibold wide active:bg-surface-2 flex items-center justify-center" aria-label={k === 'del' ? t('scan2.delete') : k}>
              {k === 'del' ? <Delete className="w-6 h-6" /> : k}
            </button>
          ))}
        </div>
      )}

      <div className="rounded-2xl bg-white p-4">
        <div className="flex justify-between text-sm font-semibold mb-2">
          <label htmlFor="wait">{t('home.waiting')}</label><span className="tabular">{waiting ? `${waiting} min` : t('home.noWaiting')}</span>
        </div>
        <input id="wait" type="range" min={0} max={30} value={waiting} className="slider"
          style={{ ['--fill' as any]: `${(waiting / 30) * 100}%` }} onChange={(e) => setWaiting(Number(e.target.value))} />
      </div>

      <div className="grid grid-cols-[auto_1fr] gap-3">
        <button onClick={() => { setValue(''); setStep('camera'); }} className="btn-ghost h-14 px-5">{t('scan2.scanAgain')}</button>
        <button onClick={finish} disabled={!Number(value)} className="btn-dark h-14 text-lg">{t('scan2.seeResult')}</button>
      </div>
    </div>
  );
}
