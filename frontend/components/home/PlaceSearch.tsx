'use client';

// Full-height search inside the sheet: pickup (your location by default) and destination,
// results appear as you type, recent places before you type.
import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Clock, Loader2, MapPin, Navigation } from '@/components/icons';
import { useTranslation } from 'react-i18next';
import { geoApi, type Place } from '@/lib/api';
import { distanceKm, formatDistance, recentPlaces, rememberPlace, type LatLon } from '@/lib/location';
import type { PlanPlace } from '@/store';

const toPlan = (p: Place): PlanPlace => ({ name: p.name || p.display_name.split(',')[0], pos: [Number(p.lat), Number(p.lon)] });

export function PlaceSearch({ me, pickup, onDone, onClose }: {
  me: LatLon | null;
  pickup: PlanPlace | null;
  onDone: (pickup: PlanPlace | null, drop: PlanPlace) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [field, setField] = useState<'pickup' | 'drop'>('drop');
  const [pickText, setPickText] = useState(pickup?.name || '');
  const [dropText, setDropText] = useState('');
  const [pick, setPick] = useState<PlanPlace | null>(pickup);
  const [results, setResults] = useState<Place[]>([]);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const text = field === 'drop' ? dropText : pickText;

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (text.trim().length < 2) { setResults([]); return; }
    timer.current = setTimeout(async () => {
      setBusy(true);
      setResults(await geoApi.search(text.trim(), me).catch(() => []));
      setBusy(false);
    }, 300);
  }, [text, me]);

  const choose = (place: Place) => {
    rememberPlace(place);
    const p = toPlan(place);
    if (field === 'pickup') { setPick(p); setPickText(p.name); setField('drop'); setResults([]); return; }
    onDone(pick, p);
  };

  const list = text.trim().length >= 2 ? results : recentPlaces();

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-start gap-3 px-5 pt-3">
        <button onClick={onClose} className="w-11 h-11 -ml-2 rounded-full flex items-center justify-center shrink-0" aria-label={t('nav.back')}>
          <ArrowLeft className="w-6 h-6" />
        </button>
        <div className="flex-1 min-w-0 space-y-2">
          <label className="flex items-center gap-3 h-12 px-4 rounded-xl bg-surface-2">
            <span className="w-2.5 h-2.5 rounded-full bg-black shrink-0" aria-hidden="true" />
            <input value={pickText} onChange={(e) => { setPickText(e.target.value); setPick(null); }} onFocus={() => setField('pickup')}
              placeholder={t('home.currentLocation')} aria-label={t('home.pickup')} className="flex-1 min-w-0 bg-transparent outline-none text-[16px]" />
          </label>
          <label className={`flex items-center gap-3 h-12 px-4 rounded-xl ${field === 'drop' ? 'bg-surface-2 ring-2 ring-black' : 'bg-surface-2'}`}>
            <span className="w-2.5 h-2.5 bg-black shrink-0" aria-hidden="true" />
            <input value={dropText} onChange={(e) => setDropText(e.target.value)} onFocus={() => setField('drop')} autoFocus
              placeholder={t('home.whereTo')} aria-label={t('home.destination')} className="flex-1 min-w-0 bg-transparent outline-none text-[16px]"
              onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) choose(results[0]); }} />
            {busy && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
          </label>
        </div>
      </div>

      <ul className="flex-1 overflow-y-auto mt-3 px-5 pb-6">
        {field === 'pickup' && me && (
          <li>
            <button onClick={() => { setPick(null); setPickText(''); setField('drop'); }} className="w-full flex items-center gap-4 py-3.5 text-left">
              <span className="w-10 h-10 rounded-full bg-surface-2 flex items-center justify-center shrink-0"><Navigation className="w-5 h-5" /></span>
              <span className="font-semibold">{t('home.currentLocation')}</span>
            </button>
          </li>
        )}
        {list.map((p, i) => (
          <li key={`${p.lat},${p.lon},${i}`} className="border-b border-line last:border-0">
            <button onClick={() => choose(p)} className="w-full flex items-center gap-4 py-3.5 text-left">
              <span className="w-10 h-10 rounded-full bg-surface-2 flex items-center justify-center shrink-0">
                {text.trim().length >= 2 ? <MapPin className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block font-semibold truncate">{p.name || p.display_name.split(',')[0]}</span>
                <span className="block text-sm text-muted-foreground truncate">{p.display_name}</span>
              </span>
              {me && <span className="text-sm text-muted-foreground shrink-0">{formatDistance(distanceKm(me, [Number(p.lat), Number(p.lon)]))}</span>}
            </button>
          </li>
        ))}
        {text.trim().length >= 2 && !busy && results.length === 0 && (
          <li className="py-6 text-center text-muted-foreground">{t('home.noPlaces')}</li>
        )}
      </ul>
    </div>
  );
}
