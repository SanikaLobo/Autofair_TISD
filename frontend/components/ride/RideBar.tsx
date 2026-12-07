'use client';

// Shown on every screen while a ride is on: which auto, the family link, and "End ride".
import React from 'react';
import { useRouter } from 'next/navigation';
import { Share2, Square } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useRideStore } from '@/store';
import { endRide } from '@/lib/ride';
import { prettyPlate } from '@/lib/plate';

export function RideBar() {
  const { t } = useTranslation();
  const router = useRouter();
  const { trip } = useRideStore();
  if (!trip) return null;

  const share = async () => {
    const text = `${t('ride.shareText')} ${trip.shareUrl}`;
    try { await navigator.share({ text }); }
    catch { window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank'); }
  };

  const end = async () => {
    await endRide();
    router.push('/scan');
  };

  return (
    <div className="card-dark rounded-3xl p-3 pl-4 mb-5 flex items-center gap-3">
      <span className="w-2.5 h-2.5 rounded-full bg-success animate-pulse shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-primary truncate">{t('ride.onRide')}{trip.plate ? ` · ${prettyPlate(trip.plate)}` : ''}</p>
        <p className="text-xs text-white/60">{t('ride.familyCanFollow')}</p>
      </div>
      <button onClick={share} className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center shrink-0" aria-label={t('ride.share')}>
        <Share2 className="w-5 h-5" />
      </button>
      <button onClick={end} className="h-11 px-4 rounded-full bg-primary text-foreground text-sm font-semibold flex items-center gap-1.5 shrink-0">
        <Square className="w-3.5 h-3.5 fill-current" /> {t('ride.end')}
      </button>
    </div>
  );
}
