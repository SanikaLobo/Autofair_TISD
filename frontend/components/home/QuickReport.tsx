'use client';

// Report a driver in a few taps, from a bottom sheet: auto number (typed or scanned), what happened,
// where (filled in from GPS). Ends on a clear confirmation the passenger can show the driver.
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Camera, Check, ImagePlus, Loader2, MapPin, X } from '@/components/icons';
import { normalizeImageFile } from '@/lib/imageUtils';
import { useTranslation } from 'react-i18next';
import { complaintApi, geoApi, plateApi } from '@/lib/api';
import { quickFix } from '@/lib/location';
import { isPlate, normalizePlate, prettyPlate } from '@/lib/plate';
import { PlateScannerOverlay } from '@/components/scan/LiveScanner';
import { toEnglish } from '@/lib/voice';
import { useFareStore } from '@/store';
import { VoiceButton } from '@/components/shared/VoiceButton';

export type ReportKind = 'refused_to_go' | 'overcharging' | 'refused_meter' | 'rude_behavior' | 'unsafe_driving' | 'harassment';
const KINDS: ReportKind[] = ['refused_to_go', 'overcharging', 'refused_meter', 'rude_behavior', 'unsafe_driving', 'harassment'];
// what the backend stores for each
const CATEGORY: Record<ReportKind, string> = {
  refused_to_go: 'refusal_to_go', overcharging: 'overcharging', refused_meter: 'overcharging',
  rude_behavior: 'rude_behavior', unsafe_driving: 'unsafe_driving', harassment: 'harassment',
};


export function QuickReport({ open, onClose, initial = 'refused_to_go', plate: givenPlate }: { open: boolean; onClose: () => void; initial?: ReportKind; plate?: string }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const ridePlate = useFareStore((s) => s.ridePlate);
  const [kind, setKind] = useState<ReportKind>(initial);
  const [plate, setPlate] = useState('');
  const [note, setNote] = useState('');
  const [place, setPlace] = useState<{ lat: number; lng: number; name: string } | null>(null);
  const [state, setState] = useState<'form' | 'sending' | 'done'>('form');
  const [scanning, setScanning] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [at, setAt] = useState<Date | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const cam = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const addPhotos = async (list: FileList | null) => {
    if (!list) return;
    const ready = await Promise.all(Array.from(list).map((f) => normalizeImageFile(f).catch(() => null)));
    setPhotos((p) => [...p, ...ready.filter(Boolean) as File[]].slice(0, 3));
  };

  // Fresh sheet each time it opens, with the place already worked out
  useEffect(() => {
    if (!open) return;
    setPhotos([]); setKind(initial); setPlate(givenPlate || ridePlate ? prettyPlate(givenPlate || ridePlate) : ''); setNote(''); setState('form'); setCount(null); setPlace(null);
    quickFix().then(async (fix) => {
      if (!fix) return;
      const [lat, lng] = fix.position;
      const name = (await geoApi.reverse(lat, lng).catch(() => null))?.display_name?.split(',').slice(0, 2).join(',') || t('report.yourLocation');
      setPlace({ lat, lng, name });
    });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const key = normalizePlate(plate);
  const plateOk = !plate || isPlate(key);

  const send = async () => {
    setState('sending');
    try {
      const where = place ? { lat: place.lat, lng: place.lng, address: place.name } : undefined;
      if (kind === 'refused_to_go') {
        await plateApi.refusal({ plate: key || undefined, location: where, note: note || undefined });
      }
      if (kind !== 'refused_to_go' || photos.length) { // a refusal with photos also goes to the RTO as a report
        const fd = new FormData();
        fd.append('type', kind === 'overcharging' || kind === 'refused_meter' ? 'fare' : 'misconduct');
        fd.append('categories', JSON.stringify([CATEGORY[kind]]));
        fd.append('description', note || t(`report.kinds.${kind}`));
        const en = await toEnglish(note, i18n.language.slice(0, 2));
        if (en) fd.append('descriptionEn', en);
        if (key) fd.append('autoPlate', key);
        if (where) fd.append('location', JSON.stringify(where));
        photos.forEach((ph) => fd.append('images', ph));
        await complaintApi.create(fd);
      }
      setAt(new Date());
      if (key) plateApi.get(key).then((p) => setCount(p.complaintCount)).catch(() => {});
      setState('done');
      navigator.vibrate?.(40);
    } catch {
      setState('form');
    }
  };

  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div className="fixed inset-0 z-[200] bg-black/50 flex items-end" onClick={onClose}>
      <div className="sheet w-full max-h-[92vh] overflow-y-auto pb-[calc(env(safe-area-inset-bottom,0px)+20px)]" onClick={(e) => e.stopPropagation()}
        role="dialog" aria-modal="true" aria-labelledby="qr-title">
        <div className="flex justify-center pt-2.5"><span className="grabber" /></div>
        {state !== 'done' ? (
          <div className="px-5 pt-3 space-y-5">
            <div className="flex items-center justify-between">
              <h2 id="qr-title" className="text-2xl">{t('report.title')}</h2>
              <button onClick={onClose} className="w-10 h-10 -mr-2 rounded-full bg-surface-2 flex items-center justify-center" aria-label={t('common.close')}><X className="w-5 h-5" /></button>
            </div>

            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('report.what')}>
              {KINDS.map((k) => (
                <button key={k} role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
                  className={`h-11 px-4 rounded-full text-[15px] font-semibold border transition-colors ${kind === k ? 'bg-black text-white border-black' : 'bg-white border-line'}`}>
                  {t(`report.kinds.${k}`)}
                </button>
              ))}
            </div>

            <div>
              <label htmlFor="qr-plate" className="block text-sm font-semibold mb-2">{t('report.plate')}</label>
              <div className="flex gap-2">
                <input id="qr-plate" value={plate} onChange={(e) => setPlate(e.target.value.toUpperCase())} placeholder="MH 02 AB 1234" autoCapitalize="characters"
                  className={`field flex-1 text-lg tracking-wider font-semibold ${plateOk ? '' : 'border-danger'}`} />
                <button onClick={() => setScanning(true)} className="w-14 h-14 rounded-2xl bg-primary flex items-center justify-center shrink-0" aria-label={t('plate.scan')}>
                  <Camera className="w-5 h-5" />
                </button>
              </div>
              <PlateScannerOverlay open={scanning} onClose={() => setScanning(false)} onFound={(p) => setPlate(prettyPlate(p))} />
            </div>

            <div className="relative">
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} placeholder={t('report.note')}
                className="field h-auto py-3 pr-14" aria-label={t('report.note')} />
              <VoiceButton onText={(x) => setNote((n) => (n ? `${n} ${x}` : x))} />
            </div>

            <div className="flex flex-wrap gap-2 items-center">
              {photos.map((ph, i) => (
                <span key={i} className="relative w-16 h-16 rounded-xl overflow-hidden bg-surface-2">
                  <img src={URL.createObjectURL(ph)} alt="" className="w-full h-full object-cover" />
                  <button onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))} className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center" aria-label={t('common.delete')}><X className="w-3 h-3" /></button>
                </span>
              ))}
              {photos.length < 3 && (
                <>
                  <button onClick={() => cam.current?.click()} className="h-16 px-4 rounded-xl bg-black text-white flex items-center gap-2 text-sm font-semibold">
                    <Camera className="w-5 h-5" /> {t('report.takePhoto')}
                  </button>
                  <button onClick={() => file.current?.click()} className="h-16 px-4 rounded-xl border border-black/20 flex items-center gap-2 text-sm font-semibold">
                    <ImagePlus className="w-5 h-5" /> {t('report.gallery')}
                  </button>
                </>
              )}
              <input ref={cam} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { addPhotos(e.target.files); e.target.value = ''; }} />
              <input ref={file} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addPhotos(e.target.files); e.target.value = ''; }} />
            </div>

            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <MapPin className="w-4 h-4 shrink-0" /> {place ? place.name : t('report.locating')}
            </p>

            <button onClick={send} disabled={state === 'sending' || !plateOk} className="btn-danger w-full h-14 text-lg">
              {state === 'sending' ? <Loader2 className="w-5 h-5 animate-spin" /> : t('report.send')}
            </button>
          </div>
        ) : (
          <div className="px-5 pt-6 space-y-5">
            <span className="w-16 h-16 rounded-full bg-success text-white flex items-center justify-center"><Check className="w-9 h-9" strokeWidth={3} /></span>
            <div>
              <h2 className="text-[28px] leading-tight">{t('report.sent')}</h2>
              <p className="text-muted-foreground mt-1">{t('report.sentHint')}</p>
            </div>
            <dl className="rounded-2xl bg-surface-2 divide-y divide-line">
              <div className="flex justify-between gap-4 px-4 py-3"><dt className="text-muted-foreground">{t('report.what')}</dt><dd className="font-semibold text-right">{t(`report.kinds.${kind}`)}</dd></div>
              {key && <div className="flex justify-between gap-4 px-4 py-3"><dt className="text-muted-foreground">{t('report.plate')}</dt><dd className="font-bold tracking-wider">{prettyPlate(key)}</dd></div>}
              {place && <div className="flex justify-between gap-4 px-4 py-3"><dt className="text-muted-foreground">{t('report.where')}</dt><dd className="font-semibold text-right truncate">{place.name}</dd></div>}
              {at && <div className="flex justify-between gap-4 px-4 py-3"><dt className="text-muted-foreground">{t('report.when')}</dt><dd className="font-semibold">{at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</dd></div>}
            </dl>
            {count != null && count > 1 && <p className="rounded-2xl bg-danger/10 text-danger font-semibold px-4 py-3">{t('report.repeat', { count })}</p>}
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => { onClose(); router.push('/history'); }} className="btn-ghost h-14">{t('report.viewActivity')}</button>
              <button onClick={onClose} className="btn-dark h-14">{t('verify2.done')}</button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
