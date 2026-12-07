'use client';

// Check an auto before getting in: scan or type its number plate and see its rating,
// reviews, complaints and a simple good / avoid badge.
import React, { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { Camera, Search, Star, ShieldCheck, ShieldAlert, Sparkles, CircleHelp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { plateApi, PlateProfile } from '@/lib/api';
import { isPlate, normalizePlate, prettyPlate } from '@/lib/plate';
import { readPlate } from '@/lib/plateOcr';
import { useFareStore } from '@/store';
import { startRide } from '@/lib/ride';
import { useToast } from '@/components/shared/Toast';
import { QuickReport } from '@/components/home/QuickReport';
import { Ban } from 'lucide-react';

const BADGE = {
  good: { cls: 'bg-success text-white', Icon: ShieldCheck },
  avoid: { cls: 'bg-danger text-white', Icon: ShieldAlert },
  mixed: { cls: 'bg-warning text-foreground', Icon: CircleHelp },
  new: { cls: 'bg-surface-2 text-foreground', Icon: Sparkles },
} as const;

const fileToDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(file);
  });

export default function PlatePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { setRidePlate } = useFareStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<'' | 'scan' | 'load'>('');
  const [profile, setProfile] = useState<PlateProfile | null>(null);
  const [reporting, setReporting] = useState(false);

  const load = async (raw: string) => {
    const plate = normalizePlate(raw);
    if (!isPlate(plate)) return toast.error(t('plate.badPlate'), 'MH 02 AB 1234');
    setText(prettyPlate(plate));
    setBusy('load');
    try { setProfile(await plateApi.get(plate)); }
    catch (err: any) { toast.error(t('common.error'), err.message || ''); }
    finally { setBusy(''); }
  };

  const onPhoto = async (file?: File) => {
    if (!file) return;
    setBusy('scan');
    const plate = await readPlate(await fileToDataUrl(file));
    setBusy('');
    if (plate) load(plate);
    else toast.error(t('plate.notRead'), t('plate.typeIt'));
  };

  // Starts the ride (live link for family, SOS gestures) and goes on to the fare check
  const board = async () => {
    if (!profile) return;
    setRidePlate(profile.plate);
    await startRide({ plate: profile.plate, startedBy: 'plate' }).catch(() => {}); // offline: the fare check still works
    router.push('/dashboard');
  };

  const badge = profile && BADGE[profile.badge];

  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <h1 className="text-[28px] leading-tight">{t('plate.title')}</h1>

      <form onSubmit={(e) => { e.preventDefault(); load(text); }} className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value.toUpperCase())} className="field flex-1 uppercase tracking-wider text-lg"
          placeholder="MH 02 AB 1234" aria-label={t('plate.plateNumber')} autoCapitalize="characters" />
        <button type="submit" disabled={!!busy} className="btn-dark w-14 h-14 shrink-0 !px-0" aria-label={t('plate.check')}>
          <Search className="w-5 h-5" />
        </button>
      </form>
      <button onClick={() => fileRef.current?.click()} disabled={!!busy} className="btn-primary w-full h-14">
        <Camera className="w-5 h-5" /> {busy === 'scan' ? t('plate.reading') : t('plate.scan')}
      </button>
      <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden"
        onChange={(e) => { onPhoto(e.target.files?.[0]); e.target.value = ''; }} />

      {busy === 'load' && <div className="h-40 card animate-pulse" />}

      {profile && badge && !busy && (
        <>
          {/* The plate itself, styled like a real one, with the verdict */}
          <section className="card p-5 space-y-4">
            <div className="mx-auto w-fit px-5 py-2 rounded-lg border-[3px] border-foreground bg-white font-mono text-2xl font-bold tracking-widest">
              {prettyPlate(profile.plate)}
            </div>
            <div className={`rounded-2xl p-4 flex items-center gap-3 ${badge.cls}`}>
              <badge.Icon className="w-8 h-8 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-lg font-semibold">{t(`plate.badge.${profile.badge}`)}</p>
                <p className="text-sm opacity-85">{t(`plate.badgeHint.${profile.badge}`)}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 divide-x divide-line text-center">
              <div><p className="text-2xl font-semibold flex items-center justify-center gap-1">{profile.rating ?? '–'}<Star className="w-4 h-4 fill-primary text-primary" /></p><p className="text-xs text-muted-foreground">{profile.reviewCount} {t('plate.reviews')}</p></div>
              <div><p className="text-2xl font-semibold">{profile.complaintCount}</p><p className="text-xs text-muted-foreground">{t('plate.complaints')}</p></div>
              <div><p className="text-2xl font-semibold">{profile.refusals}</p><p className="text-xs text-muted-foreground">{t('plate.refusals')}</p></div>
            </div>
          </section>

          <div className="space-y-3">
            <button onClick={board} className="btn-dark w-full h-14">{t('plate.takingIt')}</button>
            <button onClick={() => setReporting(true)} className="btn-ghost w-full h-14"><Ban className="w-5 h-5 text-danger" /> {t('plate.refused')}</button>
            <QuickReport open={reporting} onClose={() => setReporting(false)} plate={profile.plate} />
          </div>

          <section>
            <h2 className="section-label">{t('plate.reviews')}</h2>
            {profile.reviews.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('plate.noReviews')}</p>
            ) : (
              <ul className="card divide-y divide-line px-4">
                {profile.reviews.map((r) => (
                  <li key={r._id} className="py-3.5 space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="font-medium">{r.by} · {'★'.repeat(r.stars)}<span className="text-muted-foreground/40">{'★'.repeat(5 - r.stars)}</span></span>
                      <span className="text-muted-foreground">{format(new Date(r.date), 'dd MMM')}</span>
                    </div>
                    {r.tags?.length > 0 && <p className="text-xs text-muted-foreground">{r.tags.map((x) => t(`plate.tags.${x}`)).join(' · ')}</p>}
                    {r.comment && <p className="text-sm">{r.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
