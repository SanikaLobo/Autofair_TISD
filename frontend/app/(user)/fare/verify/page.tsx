'use client';

// The result: one big verdict, the fair fare next to what the meter showed, and the next step in one tap.
import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CheckCircle2, Flag, Share2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useFareStore, usePlan, useRideStore } from '@/store';
import { getVerdict, expectedFareFor } from '@/lib/fare';
import { complaintApi } from '@/lib/api';
import { quickFix } from '@/lib/location';
import { endRide } from '@/lib/ride';
import { logRide } from '@/lib/localDb';
import { DEMO_MODE } from '@/lib/demoData';
import { RateRide } from '@/components/ride/RateRide';
import { useToast } from '@/components/shared/Toast';

const LOOK = {
  fair: { bg: 'bg-success', text: 'text-white', key: 'fair' },
  slightly_high: { bg: 'bg-warning', text: 'text-black', key: 'slightlyHigh' },
  suspicious: { bg: 'bg-[#F97316]', text: 'text-white', key: 'suspicious' },
  likely_overcharged: { bg: 'bg-danger', text: 'text-white', key: 'overcharged' },
} as const;

export default function VerifyPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { estimatedFare: estimateOnly, fareInput, meterWaitingMinutes, meterReading, pickupAddress, dropoffAddress, distance, ridePlate, clearFareState, setRidePlate } = useFareStore();
  const resetPlan = usePlan((s) => s.reset);
  const rideOn = !!useRideStore((s) => s.trip);
  const estimatedFare = expectedFareFor(estimateOnly, fareInput, meterWaitingMinutes);
  const [reported, setReported] = useState(false);
  const [sending, setSending] = useState(false);
  const logged = useRef(false);

  const result = estimatedFare && meterReading ? getVerdict(estimatedFare, meterReading) : null;

  // Reading the meter means the ride is over: stop tracking, and keep the check in Activity (demo app)
  useEffect(() => { if (rideOn && meterReading) endRide(); }, [rideOn, meterReading]);
  useEffect(() => {
    if (!result || logged.current || !DEMO_MODE) return;
    logged.current = true;
    logRide({ pickup: pickupAddress, dropoff: dropoffAddress, totalFare: result.actualFare, expectedFare: result.expectedFare, verdict: result.verdict, plate: ridePlate });
  }, [result]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!result || !estimatedFare) {
    return (
      <div className="pt-10 space-y-4">
        <h1 className="text-[28px] leading-tight">{t('verify2.noEstimate')}</h1>
        <p className="text-muted-foreground">{t('verify2.noEstimateHint')}</p>
        <button onClick={() => router.push('/dashboard')} className="btn-dark w-full h-14">{t('home.whereTo')}</button>
        {ridePlate && <RateRide plate={ridePlate} />}
      </div>
    );
  }

  const look = LOOK[result.verdict];
  const over = result.difference > 0;

  // One tap: a complaint with everything already filled in
  const report = async () => {
    setSending(true);
    try {
      const fix = await quickFix();
      const fd = new FormData();
      fd.append('type', 'fare');
      fd.append('categories', JSON.stringify(['overcharging']));
      fd.append('description', t('verify2.autoDescription', { meter: result.actualFare, fair: result.expectedFare }));
      if (ridePlate) fd.append('autoPlate', ridePlate);
      fd.append('expectedFare', String(result.expectedFare));
      fd.append('actualFare', String(result.actualFare));
      if (meterWaitingMinutes) fd.append('waitingMinutes', String(meterWaitingMinutes));
      if (fix) fd.append('location', JSON.stringify({ lat: fix.position[0], lng: fix.position[1] }));
      if (pickupAddress || dropoffAddress) fd.append('route', JSON.stringify({ pickup: pickupAddress, dropoff: dropoffAddress, distance: distance ?? undefined }));
      await complaintApi.create(fd);
      setReported(true);
      toast.success(t('verify2.reported'), t('verify2.reportedHint'));
    } catch (e: any) {
      toast.error(t('common.error'), e.message || '');
    } finally {
      setSending(false);
    }
  };

  const share = async () => {
    const text = t('verify2.shareText', { meter: result.actualFare, fair: result.expectedFare, verdict: t(`verification.${look.key}`) });
    try { await navigator.share({ text }); } catch { window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank'); }
  };

  const done = () => { clearFareState(); setRidePlate(''); resetPlan(); router.push('/dashboard'); };

  return (
    <div className="space-y-4">
      <section className={`-mx-5 -mt-4 px-5 pt-6 pb-7 ${look.bg} ${look.text}`}>
        {result.verdict === 'fair' ? <CheckCircle2 className="w-10 h-10" aria-hidden="true" /> : <AlertTriangle className="w-10 h-10" aria-hidden="true" />}
        <h1 className={`text-[40px] leading-none mt-3 ${look.text}`}>{t(`verification.${look.key}`)}</h1>
        <p className="mt-2 text-lg opacity-90">
          {result.verdict === 'fair' ? t('verify2.payIt') : t('verify2.over', { amount: Math.abs(result.difference).toFixed(0), pct: result.differencePercent })}
        </p>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white p-4">
          <p className="text-sm text-muted-foreground">{t('home.fairFare')}</p>
          <p className="wide tabular text-[34px] font-bold leading-none mt-1">₹{result.expectedFare}</p>
        </div>
        <div className="rounded-2xl bg-black text-white p-4">
          <p className="text-sm text-white/60">{t('scan2.meterShows')}</p>
          <p className={`wide tabular text-[34px] font-bold leading-none mt-1 ${over && result.verdict !== 'fair' ? 'text-[#FF6A55]' : 'text-primary'}`}>₹{result.actualFare}</p>
        </div>
      </div>

      {result.isOvercharged && (
        <button onClick={report} disabled={reported || sending} className="btn-danger w-full h-14 text-lg">
          <Flag className="w-5 h-5" /> {reported ? t('verify2.reported') : t('verify2.report')}
        </button>
      )}
      <button onClick={share} className="btn-ghost w-full h-14"><Share2 className="w-5 h-5" /> {t('verify2.share')}</button>

      <RateRide plate={ridePlate} />

      <button onClick={done} className="btn-dark w-full h-14 text-lg">{t('verify2.done')}</button>
    </div>
  );
}
