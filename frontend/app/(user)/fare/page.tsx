'use client';

import React, { useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import { Calculator, Clock, Moon, Milestone, Info, Share2, Camera } from 'lucide-react';
import { calculateFare } from '@/lib/fare';
import { useFareStore } from '@/store';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';

// Dynamically import FareMap with SSR disabled since it relies on window/leaflet
const TripTracker = dynamic(() => import('@/components/map/TripTracker'), { ssr: false });
const FareMap = dynamic(() => import('@/components/map/FareMap'), { 
  ssr: false,
  loading: () => <div className="h-64 w-full bg-surface-2 animate-pulse border-[3px] border-black flex items-center justify-center font-bold">LOADING MAP...</div>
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
    <div className="space-y-6 max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="font-display text-3xl font-black uppercase mb-1">{t('fare.title')}</h1>
        <p className="text-black font-bold bg-white inline-block px-2 border-2 border-black shadow-neo-sm">
          {t('home.subtitle')}
        </p>
      </div>

      {/* Map Section */}
      <div className="neo-card p-4 sm:p-6 bg-white">
        <FareMap onRouteCalculated={handleRouteCalculated} />
        
        {distance > 0 && (
          <div className="mt-4 p-3 border-2 border-black bg-surface-2 font-bold flex items-center gap-2">
            <Milestone className="w-5 h-5 text-primary" />
            <span>{t('fare.distance')}:</span>
            <span className="text-primary text-xl ml-auto">{distance.toFixed(2)} km</span>
          </div>
        )}
        {distance > 0 && approximate && (
          <p className="mt-2 text-xs font-bold text-black/70" role="note">
            Road routing is unavailable right now, so this is an approximate distance. Use the GPS trip tracker below for a measured distance.
          </p>
        )}

        <TripTracker onUseDistance={(km) => { setDistance(km); setApproximate(false); }} />
      </div>

      {/* Manual Adjustments Form */}
      <div className="neo-card p-4 sm:p-6 bg-white space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="section-label">{t('fare.waitingTime')}</label>
            <div className="relative">
              <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-black" />
              <input
                type="number"
                value={waitingTime}
                onChange={(e) => setWaitingTime(e.target.value)}
                placeholder="0"
                min="0"
                className="input-neo pl-10"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="section-label flex items-center gap-1">
              <Moon className="w-4 h-4" /> {t('fare.departureTime')}
            </label>
            <input
              type="datetime-local"
              value={departureTime}
              onChange={(e) => setDepartureTime(e.target.value)}
              className="input-neo"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 p-4 border-[3px] border-black bg-surface">
          <input
            type="checkbox"
            id="hasToll"
            checked={hasToll}
            onChange={(e) => setHasToll(e.target.checked)}
            className="w-5 h-5 border-2 border-black accent-black"
          />
          <label htmlFor="hasToll" className="font-bold cursor-pointer uppercase text-sm">
            {t('fare.tollCharges')}
          </label>
          {hasToll && (
            <input
              type="number"
              value={tollAmount}
              onChange={(e) => setTollAmount(e.target.value)}
              placeholder="₹ amount"
              className="ml-auto w-32 input-neo py-1 min-h-[40px]"
            />
          )}
        </div>

        <button onClick={handleCalculate} className="btn-primary w-full h-14 mt-4">
          <Calculator className="w-5 h-5 mr-2" />
          {t('fare.calculate')}
        </button>
      </div>

      {/* Result Card */}
      {result && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="neo-card p-6 bg-surface border-success shadow-[6px_6px_0px_0px_#22C55E]"
        >
          <div className="flex items-center justify-between mb-4 border-b-2 border-black pb-4">
            <h2 className="font-display font-black text-2xl uppercase">{t('verification.title')}</h2>
            {result.isNightSurcharge && (
              <span className="badge-neo bg-black text-white">
                <Moon className="w-3 h-3 text-warning" />
                {t('fare.nightSurcharge')}
              </span>
            )}
          </div>

          <div className="space-y-3 mb-4">
            {breakdownItems.filter(i => i.show).map((item) => (
              <div key={item.label} className="flex items-center justify-between font-bold text-sm">
                <span>{item.label}</span>
                <span>₹{item.amount.toFixed(2)}</span>
              </div>
            ))}
          </div>

          <div className="bg-success text-black p-4 border-[3px] border-black flex items-center justify-between mb-4">
            <span className="font-black uppercase tracking-wider">{t('fare.totalFare')}</span>
            <span className="font-display text-4xl font-black">₹{result.totalFare}</span>
          </div>

          <div className="bg-white border-2 border-black p-3 mb-6">
            <div className="flex justify-between text-xs font-bold uppercase mb-2">
              <span>{t('fare.estimatedRange')}</span>
              <span>₹{result.fareRangeMin} – ₹{result.fareRangeMax}</span>
            </div>
            <div className="relative h-3 bg-black rounded-full overflow-hidden border-2 border-black">
              <div
                className="absolute h-full bg-gradient-to-r from-success via-primary to-danger"
                style={{ left: '0%', right: '0%' }}
              />
              <div
                className="absolute w-4 h-4 bg-white border-2 border-black top-1/2 -translate-y-1/2 shadow-neo-sm"
                style={{ left: '50%', transform: 'translateX(-50%) translateY(-50%)' }}
              />
            </div>
          </div>

          <div className="flex gap-3">
            <button onClick={handleScanMeter} className="btn-primary flex-1 shadow-[4px_4px_0px_0px_#000]">
              <Camera className="w-5 h-5 mr-2" />
              {t('scan.title')}
            </button>
            <button onClick={shareEstimate} className="btn-ghost shadow-[4px_4px_0px_0px_#000]">
              <Share2 className="w-5 h-5" />
            </button>
          </div>
        </motion.div>
      )}

      {/* Info card */}
      <div className="neo-card p-6 bg-white mt-8">
        <div className="flex gap-3">
          <Info className="w-6 h-6 text-primary flex-shrink-0" />
          <div>
            <p className="font-bold uppercase tracking-wider mb-2">Mumbai Auto Tariff Rates</p>
            <ul className="space-y-1 text-sm font-bold">
              <li>• {t('fare.baseFare')}: ₹26 (1.5 km)</li>
              <li>• {t('fare.distanceCharge')}: ₹17.14 / km</li>
              <li>• {t('fare.waitingTime')}: ₹1 / 80s</li>
              <li>• {t('fare.nightSurcharge')}: +25%</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
