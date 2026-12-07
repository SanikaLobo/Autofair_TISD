'use client';

// Check the meter. The camera opens straight away and reads the meter live; the passenger can also
// take a photo, pick one from the gallery, or tap the fare in on a big keypad. Then confirm and see the result.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Image as ImageIcon, Keyboard, Minus, Plus, Zap, ZapOff, Delete } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useFareStore, usePlan } from '@/store';
import { GUIDE, readMeterFrame, readMeterPhoto, snapshot } from '@/lib/meterOcr';

type Step = 'camera' | 'reading' | 'keypad' | 'confirm';

export default function ScanPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { setMeterReading, setMeterWaitingMinutes, estimatedFare } = useFareStore();
  const planWaiting = usePlan((s) => s.waiting);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const last = useRef<number | null>(null);

  const [step, setStep] = useState<Step>('camera');
  const [value, setValue] = useState('');
  const [waiting, setWaiting] = useState(planWaiting);
  const [note, setNote] = useState('');
  const [camError, setCamError] = useState(false);
  const [torch, setTorch] = useState<boolean | null>(null); // null = not available

  const stop = useCallback(() => { stream.current?.getTracks().forEach((tr) => tr.stop()); stream.current = null; }, []);

  const found = useCallback((v: number, how: string) => {
    stop();
    setValue(String(v));
    setNote(how);
    setStep('confirm');
    navigator.vibrate?.(60);
  }, [stop]);

  // Open the camera
  useEffect(() => {
    if (step !== 'camera') return;
    let off = false;
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } })
      .then((s) => {
        if (off) return s.getTracks().forEach((tr) => tr.stop());
        stream.current = s;
        const caps = (s.getVideoTracks()[0]?.getCapabilities?.() ?? {}) as { torch?: boolean };
        setTorch(caps.torch ? false : null);
        if (video.current) { video.current.srcObject = s; video.current.play().catch(() => {}); }
      })
      .catch(() => setCamError(true));
    return () => { off = true; stop(); };
  }, [step, stop]);

  // Live reading: accept when two readings in a row agree (within ₹1)
  useEffect(() => {
    if (step !== 'camera') return;
    const id = window.setInterval(async () => {
      if (busy.current || !video.current) return;
      busy.current = true;
      const r = await readMeterFrame(video.current).catch(() => null);
      busy.current = false;
      if (!r) { last.current = null; return; }
      if (last.current != null && Math.abs(last.current - r.value) <= 1) found(r.value, t('scan2.readLive'));
      last.current = r.value;
    }, 450);
    return () => window.clearInterval(id);
  }, [step, found, t]);

  const readPhoto = async (src: string) => {
    stop();
    setStep('reading');
    const r = await readMeterPhoto(src).catch(() => null);
    if (r) found(r.value, t('scan2.readPhoto'));
    else { setNote(t('scan2.notRead')); setValue(''); setStep('keypad'); }
  };

  const shutter = () => video.current && readPhoto(snapshot(video.current));

  const onFile = (f?: File) => {
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => readPhoto(reader.result as string);
    reader.readAsDataURL(f);
  };

  const toggleTorch = async () => {
    const track = stream.current?.getVideoTracks()[0];
    if (!track || torch === null) return;
    await track.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] }).then(() => setTorch(!torch)).catch(() => setTorch(null));
  };

  const press = (k: string) => setValue((v) => (k === 'del' ? v.slice(0, -1) : (v + k).replace(/^0+(?=\d)/, '').slice(0, 5)));
  const bump = (d: number) => setValue((v) => String(Math.max(0, Math.round((Number(v) || 0) + d))));

  const finish = () => {
    const v = Number(value);
    if (!v) return;
    setMeterReading(v);
    setMeterWaitingMinutes(waiting);
    router.push('/fare/verify');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[30px] leading-tight">{t('scan2.title')}</h1>
        <p className="text-muted-foreground">{step === 'camera' ? t('scan2.pointHint') : note}</p>
      </div>

      {(step === 'camera' || step === 'reading') && (
        <>
          <div className="relative aspect-[3/4] rounded-3xl overflow-hidden bg-black">
            {camError ? (
              <p className="absolute inset-0 flex items-center justify-center p-8 text-center text-white/80">{t('scan2.noCamera')}</p>
            ) : <video ref={video} playsInline muted className="absolute inset-0 w-full h-full object-cover" />}
            {/* Guide box: the reader looks here first */}
            <div className="absolute border-[3px] border-primary rounded-2xl shadow-[0_0_0_999px_rgba(0,0,0,0.45)]"
              style={{ left: `${GUIDE.x * 100}%`, top: `${GUIDE.y * 100}%`, width: `${GUIDE.w * 100}%`, height: `${GUIDE.h * 100}%` }} />
            <p className="absolute bottom-4 inset-x-0 text-center text-white text-sm font-medium">
              {step === 'reading' ? t('scan2.reading') : t('scan2.liveHint')}
            </p>
            {torch !== null && (
              <button onClick={toggleTorch} className="absolute top-3 right-3 w-11 h-11 rounded-full bg-black/60 text-white flex items-center justify-center" aria-label={t('scan2.torch')}>
                {torch ? <ZapOff className="w-5 h-5" /> : <Zap className="w-5 h-5" />}
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 items-center">
            <button onClick={() => file.current?.click()} className="justify-self-start w-14 h-14 rounded-full bg-white shadow-[var(--shadow-soft)] flex items-center justify-center" aria-label={t('scan2.gallery')}>
              <ImageIcon className="w-6 h-6" />
            </button>
            <button onClick={shutter} disabled={step === 'reading' || camError} className="justify-self-center w-20 h-20 rounded-full border-[5px] border-black bg-primary active:scale-95 transition-transform disabled:opacity-50" aria-label={t('scan2.takePhoto')} />
            <button onClick={() => { stop(); setNote(t('scan2.typeHint')); setStep('keypad'); }} className="justify-self-end w-14 h-14 rounded-full bg-white shadow-[var(--shadow-soft)] flex items-center justify-center" aria-label={t('scan2.type')}>
              <Keyboard className="w-6 h-6" />
            </button>
          </div>
          <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
        </>
      )}

      {(step === 'keypad' || step === 'confirm') && (
        <>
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
                <button key={k} onClick={() => press(k)} className="h-16 rounded-2xl bg-white text-2xl font-semibold wide active:bg-surface-2 flex items-center justify-center" aria-label={k === 'del' ? t('scan2.delete') : k}>
                  {k === 'del' ? <Delete className="w-6 h-6" /> : k}
                </button>
              ))}
            </div>
          )}

          <div className="rounded-2xl bg-white p-4">
            <div className="flex justify-between text-sm font-semibold mb-2">
              <label htmlFor="wait">{t('home.waiting')}</label><span className="tabular">{waiting} min</span>
            </div>
            <input id="wait" type="range" min={0} max={30} value={waiting} className="slider"
              style={{ ['--fill' as any]: `${(waiting / 30) * 100}%` }} onChange={(e) => setWaiting(Number(e.target.value))} />
          </div>

          <div className="grid grid-cols-[auto_1fr] gap-3">
            <button onClick={() => { setValue(''); setStep('camera'); }} className="btn-ghost h-14 px-5">{t('scan2.scanAgain')}</button>
            <button onClick={finish} disabled={!Number(value)} className="btn-dark h-14 text-lg">{t('scan2.seeResult')}</button>
          </div>
        </>
      )}
    </div>
  );
}
