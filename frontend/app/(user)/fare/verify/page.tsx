'use client';

// The result: one big verdict, the fair fare next to what the meter showed, and the next step in one tap.
import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Check, CheckCircle2, Flag, Share2 } from '@/components/icons';
import { prettyPlate } from '@/lib/plate';
import { useTranslation } from 'react-i18next';
import { useFareStore, usePlan, useRideStore, type PlanPlace } from '@/store';
import { getVerdict, expectedFareFor, calculateFare } from '@/lib/fare';
import { complaintApi, geoApi } from '@/lib/api';
import { PlaceSearch } from '@/components/home/PlaceSearch';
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
  const { estimatedFare: estimateOnly, fareInput, meterWaitingMinutes, meterReading, pickupAddress, dropoffAddress, distance, ridePlate, clearFareState, setRidePlate, setFareInput, setEstimate, setRoute } = useFareStore();
  const resetPlan = usePlan((s) => s.reset);
  const rideOn = !!useRideStore((s) => s.trip);
  const estimatedFare = expectedFareFor(estimateOnly, fareInput, meterWaitingMinutes);
  const [reported, setReported] = useState(false);
  const [sending, setSending] = useState(false);
  const [picking, setPicking] = useState(false);
  const logged = useRef(false);

  const result = estimatedFare && meterReading ? getVerdict(estimatedFare, meterReading) : null;

  // Reading the meter means the ride is over: stop tracking, and keep the check in Activity (demo app)
  useEffect(() => { if (rideOn && meterReading) endRide(); }, [rideOn, meterReading]);
  useEffect(() => {
    if (!result || logged.current || !DEMO_MODE) return;
    logged.current = true;
    logRide({ pickup: pickupAddress, dropoff: dropoffAddress, totalFare: result.actualFare, expectedFare: result.expectedFare, verdict: result.verdict, plate: ridePlate });
  }, [result]); // eslint-disable-line react-hooks/exhaustive-deps

  // Meter read but no trip planned: pick where you went, and the verdict appears right here
  const pickDestination = async (pickup: PlanPlace | null, drop: PlanPlace) => {
    setPicking(false);
    const from = pickup?.pos || (await quickFix())?.position;
    if (!from) return toast.error(t('common.error'), t('home.locationOff'));
    const r = await geoApi.route(from, drop.pos).catch(() => null);
    if (!r) return toast.error(t('common.error'), t('home.noRoute'));
    const input = { distance: r.distanceKm, waitingMinutes: meterWaitingMinutes ?? 0, departureTime: new Date() };
    const est = calculateFare(input);
    setFareInput(input);
    setEstimate(est.totalFare, est.breakdown);
    setRoute(pickup?.name || t('home.currentLocation'), drop.name, r.distanceKm);
  };

  if (!result || !estimatedFare) {
    return (
      <div className="pt-6 space-y-4">
        {meterReading ? <p className="text-muted-foreground">{t('scan2.meterShows')} <b className="text-foreground tabular">₹{meterReading}</b></p> : null}
        <h1 className="text-[28px] leading-tight">{t('verify2.noEstimate')}</h1>
        <p className="text-muted-foreground">{t('verify2.noEstimateHint')}</p>
        <button onClick={() => setPicking(true)} className="btn-dark w-full h-14 text-lg">{t('home.whereTo')}</button>
        {ridePlate && <RateRide plate={ridePlate} />}
        {picking && (
          <div className="fixed inset-0 z-[70] bg-white pt-[env(safe-area-inset-top,0px)]">
            <PlaceSearch me={null} pickup={null} onClose={() => setPicking(false)} onDone={pickDestination} />
          </div>
        )}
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

      {/* Receipt: how the fair fare adds up, and what the meter said */}
      {(() => {
        const b = fareInput ? calculateFare({ ...fareInput, waitingMinutes: meterWaitingMinutes ?? fareInput.waitingMinutes }).breakdown : null;
        const row = (label: string, v: number) => v > 0 && (
          <div className="flex justify-between py-1.5"><span className="text-muted-foreground">{label}</span><span className="tabular">₹{v.toFixed(2)}</span></div>
        );
        return (
          <section className="rounded-2xl bg-white p-4">
            <p className="font-bold">{t('verify2.receipt')}{distance ? ` · ${distance.toFixed(1)} km` : ''}</p>
            {b && <div className="mt-2 text-[15px]">
              {row(t('verify2.base'), b.baseFare)}
              {row(t('verify2.distance'), b.distanceCharge)}
              {row(t('verify2.waiting'), b.waitingCharge)}
              {row(t('verify2.night'), b.nightSurcharge)}
              {row(t('verify2.toll'), b.tollCharge)}
            </div>}
            <div className="flex justify-between items-baseline border-t border-line mt-2 pt-3">
              <span className="font-semibold">{t('home.fairFare')}</span><span className="wide tabular text-2xl font-bold">₹{result.expectedFare}</span>
            </div>
            <div className="flex justify-between items-baseline mt-1">
              <span className="font-semibold">{t('scan2.meterShows')}</span>
              <span className={`wide tabular text-2xl font-bold ${result.verdict === 'fair' ? '' : 'text-danger'}`}>₹{result.actualFare}</span>
            </div>
          </section>
        );
      })()}

      {result.isOvercharged && !reported && (
        <button onClick={report} disabled={sending} className="btn-danger w-full h-14 text-lg">
          <Flag className="w-5 h-5" /> {t('verify2.report')}
        </button>
      )}
      {reported && (
        <div className="rounded-2xl bg-success/10 p-4 flex items-start gap-3">
          <span className="w-9 h-9 rounded-full bg-success text-white flex items-center justify-center shrink-0"><Check className="w-5 h-5" strokeWidth={3} /></span>
          <div>
            <p className="font-bold">{t('report.sent')}</p>
            <p className="text-sm text-muted-foreground">{ridePlate ? `${prettyPlate(ridePlate)} · ` : ''}{t('verify2.overBy', { amount: Math.abs(result.difference).toFixed(0) })}</p>
          </div>
        </div>
      )}
      <button onClick={share} className="btn-ghost w-full h-14"><Share2 className="w-5 h-5" /> {t('verify2.share')}</button>

      <RateRide plate={ridePlate} />

      <button onClick={done} className="btn-dark w-full h-14 text-lg">{t('verify2.done')}</button>
    </div>
  );
}
