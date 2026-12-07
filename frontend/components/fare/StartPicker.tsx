'use client';

// "Where did you get in?" for a ride the app didn't track: the drop is where you are now; you pick the start.
// If auto-detect saw you get into a vehicle, that spot is offered first.
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin, Search } from '@/components/icons';
import { geoApi, type Place } from '@/lib/api';
import { nearestArea } from '@/lib/areas';
import { isNative } from '@/lib/native';
import { AutoFairNative } from '@/lib/autofairNative';
import type { PlanPlace } from '@/store';

export function StartPicker({ onPick }: { onPick: (start: PlanPlace) => void }) {
  const { t } = useTranslation();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [seen, setSeen] = useState<{ place: PlanPlace; at: number } | null>(null);

  useEffect(() => {
    if (!isNative()) return;
    AutoFairNative.detectedStart().then((d) => {
      if (d.lat == null || d.lng == null || !d.at || Date.now() - d.at > 3 * 3600_000) return; // only today's ride
      setSeen({ place: { name: t('verify2.nearArea', { area: nearestArea(d.lat, d.lng) }), pos: [d.lat, d.lng] }, at: d.at });
    }).catch(() => {});
  }, [t]);

  useEffect(() => {
    if (q.trim().length < 2) { setResults([]); return; }
    const id = setTimeout(() => geoApi.search(q).then(setResults).catch(() => setResults([])), 250);
    return () => clearTimeout(id);
  }, [q]);

  return (
    <div className="space-y-3">
      {seen && (
        <button onClick={() => onPick(seen.place)} className="w-full rounded-2xl bg-primary p-4 text-left flex items-center gap-3">
          <MapPin className="w-6 h-6 shrink-0" />
          <span className="flex-1 min-w-0">
            <span className="block font-bold truncate">{seen.place.name}</span>
            <span className="block text-sm">{t('verify2.seenAt', { time: new Date(seen.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) })}</span>
          </span>
          <span className="font-semibold">{t('verify2.useThis')}</span>
        </button>
      )}
      <label className="flex items-center gap-3 h-14 rounded-2xl bg-white px-4">
        <Search className="w-5 h-5 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('verify2.startPlaceholder')} className="flex-1 bg-transparent outline-none text-[17px]" />
      </label>
      {results.length > 0 && (
        <ul className="rounded-2xl bg-white divide-y divide-line overflow-hidden">
          {results.map((p) => (
            <li key={`${p.lat},${p.lon}`}>
              <button onClick={() => onPick({ name: p.name || p.display_name.split(',')[0], pos: [Number(p.lat), Number(p.lon)] })} className="w-full px-4 py-3 text-left">
                <span className="block font-semibold">{p.name || p.display_name.split(',')[0]}</span>
                <span className="block text-sm text-muted-foreground truncate">{p.display_name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
