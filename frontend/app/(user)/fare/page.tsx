'use client';

import React, { useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import { ArrowRight, Calculator, Clock, Moon, Milestone, Info, Share2 } from 'lucide-react';
import { FlowSteps } from '@/components/shared/FlowSteps';
import { calculateFare } from '@/lib/fare';
import { useFareStore } from '@/store';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';

// Dynamically import FareMap with SSR disabled since it relies on window/leaflet
const TripTracker = dynamic(() => import('@/components/map/TripTracker'), { ssr: false });
const FareMap = dynamic(() => import('@/components/map/FareMap'), { 
  ssr: false,
  loading: () => <div className="h-64 w-full rounded-3xl bg-surface-2 animate-pulse" />
});

export default function FarePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { setEstimate, setRoute, setFareInput, setMeterWaitingMinutes } = useFareStore();

  const [distance, setDistance] = useState<number>(0);
  const [approximate, setApproximate] = useState(false);
  const [pickupText, setPickupText] = useState('');
  const [dropoffText, setDropoffText] = useState('');
  
  const [waitingTime, setWaitingTime] = useState('0');
  const [departureTime, setDepartureTime] = useState(() => {
    // datetime-local wants local "YYYY-MM-DDTHH:mm"; toISOString() would give UTC (5.5 h behind in India)
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  });
  const [hasToll, setHasToll] = useState(false);
  const [tollAmount, setTollAmount] = useState('');
  const [result, setResult] = useState<ReturnType<typeof calculateFare> | null>(null);

  const handleRouteCalculated = useCallback((distKm: number, pickupAddr: string, dropoffAddr: string, isApprox: boolean) => {
    setDistance(distKm);
    setApproximate(isApprox);
    setPickupText(pickupAddr);
    setDropoffText(dropoffAddr);
  }, []);

  const handleCalculate = () => {
    if (distance <= 0) {
      alert(t('fare.pickupPlaceholder'));
      return;
    }

    const input = {
      distance,
      waitingMinutes: parseFloat(waitingTime) || 0,
      departureTime: new Date(departureTime),
      hasToll,
      tollAmount: parseFloat(tollAmount) || 0,
    };
    const fareResult = calculateFare(input);

    setResult(fareResult);
    setFareInput(input);
    setMeterWaitingMinutes(null);
    setEstimate(fareResult.totalFare, fareResult.breakdown);
    setRoute(pickupText, dropoffText, distance);
  };

  const handleScanMeter = () => {
    if (result) {
      router.push('/scan');
    }
  };

  const shareEstimate = () => {
    if (!result) return;
    const text = `🛺 AutoFair Estimate\nRoute: ${pickupText} → ${dropoffText}\nDistance: ${distance.toFixed(1)} km\nEstimated Fare: ₹${result.totalFare}\nRange: ₹${result.fareRangeMin} – ₹${result.fareRangeMax}\n\nVerified by AutoFair Mumbai`;
    if (navigator.share) {
      navigator.share({ title: 'AutoFair Estimate', text });
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
    }
  };

  const breakdown = result?.breakdown;
  const breakdownItems = breakdown ? [
    { label: t('fare.baseFare'), amount: breakdown.baseFare, show: true },
    { label: t('fare.distanceCharge'), amount: breakdown.distanceCharge, show: breakdown.distanceCharge > 0 },
    { label: t('fare.waitingCharge'), amount: breakdown.waitingCharge, show: breakdown.waitingCharge > 0 },
    { label: t('fare.nightSurcharge'), amount: breakdown.nightSurcharge, show: breakdown.nightSurcharge > 0 },
    { label: t('fare.tollCharges'), amount: breakdown.tollCharge, show: breakdown.tollCharge > 0 },
  ] : [];

  return (
    <div className="space-y-5 max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="space-y-4">
        <FlowSteps step={1} />
        <h1 className="text-[28px] font-normal leading-tight">{t('fare.title')}</h1>
      </div>

      {/* Where from, where to, and the road route */}
      <div className="card p-4 sm:p-6">
        <FareMap onRouteCalculated={handleRouteCalculated} />

        {distance > 0 && (
          <div className="mt-4 px-4 py-3 rounded-2xl bg-surface-2 flex items-center gap-2 text-sm">
            <Milestone className="w-4 h-4 text-muted-foreground" />
            <span className="text-muted-foreground">{t('fare.distance')}</span>
            <span className="ml-auto text-lg font-semibold">{distance.toFixed(2)} km</span>
          </div>
        )}
        {distance > 0 && approximate && (
          <p className="mt-2 text-xs text-muted-foreground" role="note">
            Road routing is unavailable right now, so this is an approximate distance. Use the GPS trip tracker below for a measured distance.
          </p>
        )}

        <TripTracker onUseDistance={(km) => { setDistance(km); setApproximate(false); }} />
      </div>

      {/* Ride details */}
      <div className="card p-4 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="section-label" htmlFor="waiting">{t('fare.waitingTime')}</label>
            <div className="relative">
              <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input id="waiting" type="number" value={waitingTime} onChange={(e) => setWaitingTime(e.target.value)} placeholder="0" min="0" className="field pl-10" />
            </div>
          </div>
          <div>
            <label className="section-label" htmlFor="departure"><Moon className="w-3.5 h-3.5" /> {t('fare.departureTime')}</label>
            <input id="departure" type="datetime-local" value={departureTime} onChange={(e) => setDepartureTime(e.target.value)} className="field" />
          </div>
        </div>

        <div className="flex items-center gap-3 px-4 min-h-14 rounded-2xl bg-surface-2">
          <input type="checkbox" id="hasToll" checked={hasToll} onChange={(e) => setHasToll(e.target.checked)} className="w-5 h-5 accent-[#1F1E1C]" />
          <label htmlFor="hasToll" className="text-sm font-medium cursor-pointer">{t('fare.tollCharges')}</label>
          {hasToll && (
            <input type="number" value={tollAmount} onChange={(e) => setTollAmount(e.target.value)} placeholder="₹ amount" className="ml-auto w-32 field py-1 min-h-10 bg-surface" />
          )}
        </div>

        <button onClick={handleCalculate} className="btn-dark w-full h-14">
          <Calculator className="w-5 h-5" />
          {t('fare.calculate')}
        </button>
      </div>

      {/* The estimate */}
      {result && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card-dark p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <p className="section-label text-white/60 mb-0">{t('fare.totalFare')}</p>
            {result.isNightSurcharge && (
              <span className="pill bg-white/10 text-primary">
                <Moon className="w-3 h-3" />
                {t('fare.nightSurcharge')}
              </span>
            )}
          </div>

          <p className="text-5xl font-semibold text-primary">₹{result.totalFare}</p>
          <p className="text-sm text-white/60 mt-1">
            {t('fare.estimatedRange')}: ₹{result.fareRangeMin} – ₹{result.fareRangeMax}
          </p>

          <div className="mt-5 pt-4 border-t border-white/10 space-y-2">
            {breakdownItems.filter(i => i.show).map((item) => (
              <div key={item.label} className="flex items-center justify-between text-sm">
                <span className="text-white/60">{item.label}</span>
                <span>₹{item.amount.toFixed(2)}</span>
              </div>
            ))}
          </div>

          <div className="flex gap-3 mt-6">
            <button onClick={handleScanMeter} className="btn-primary flex-1">
              {t('flow.next')}
              <ArrowRight className="w-5 h-5" />
            </button>
            <button onClick={shareEstimate} className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center shrink-0" aria-label={t('history.share')}>
              <Share2 className="w-5 h-5" />
            </button>
          </div>
        </motion.div>
      )}

      {/* Tariff reminder */}
      <div className="card p-5 flex gap-3">
        <Info className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
        <div>
          <p className="font-medium mb-1">{t('home.tariff')} · Mumbai</p>
          <ul className="space-y-0.5 text-sm text-muted-foreground">
            <li>{t('fare.baseFare')}: ₹26 (1.5 km)</li>
            <li>{t('fare.distanceCharge')}: ₹17.14 / km</li>
            <li>{t('fare.waitingTime')}: ₹1 / 80 s</li>
            <li>{t('fare.nightSurcharge')}: +25%</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
