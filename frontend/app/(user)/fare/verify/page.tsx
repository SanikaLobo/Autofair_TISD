'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle, FileText, Share2 } from 'lucide-react';
import { FlowSteps } from '@/components/shared/FlowSteps';
import { RateRide } from '@/components/ride/RateRide';
import { endRide } from '@/lib/ride';
import { useRideStore } from '@/store';
import { useFareStore } from '@/store';
import { getVerdict, expectedFareFor } from '@/lib/fare';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';

export default function VerifyPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { estimatedFare: estimateOnly, fareInput, meterWaitingMinutes, meterReading, pickupAddress, dropoffAddress, ridePlate } = useFareStore();
  // Includes the waiting time entered on the scan page, when there is one
  const estimatedFare = expectedFareFor(estimateOnly, fareInput, meterWaitingMinutes);
  const rideOn = !!useRideStore((s) => s.trip);

  // Reading the meter means the ride is over: stop tracking
  useEffect(() => { if (rideOn && meterReading) endRide(); }, [rideOn, meterReading]);


  if (!estimatedFare || !meterReading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-4 text-center">
        <h2 className="text-2xl font-normal">No fare to check yet</h2>
        <button onClick={() => router.push('/fare')} className="btn-primary">Go to Estimator</button>
        {ridePlate && <div className="w-full pt-6 text-left"><RateRide plate={ridePlate} /></div>}
      </div>
    );
  }

  const result = getVerdict(estimatedFare, meterReading);
  // Four verdicts from the fare engine (≤10% fair, ≤20% slightly high, ≤40% suspicious, above that likely overcharged)
  const isOvercharged = result.isOvercharged;
  const verdictLook = {
    fair: { bg: 'bg-success text-white', key: 'fair' },
    slightly_high: { bg: 'bg-warning text-foreground', key: 'slightlyHigh' },
    suspicious: { bg: 'bg-[#E0703A] text-white', key: 'suspicious' },
    likely_overcharged: { bg: 'bg-danger text-white', key: 'overcharged' },
  }[result.verdict];
  const differenceSign = result.difference > 0 ? '+' : '';

  const shareViaWhatsApp = () => {
    let text = '';
    if (isOvercharged) {
      text = `🚨 *URGENT: AUTO SCAM* 🚨\n\nI am being scammed right now.\nRoute: ${pickupAddress || 'Unknown'} to ${dropoffAddress || 'Unknown'}\nExpected Fare: ₹${estimatedFare}\nMeter Showing: ₹${meterReading}\nDifference: ${result.differencePercent}%\n\nPlease help or track my location via AutoFair app!`;
    } else {
      text = `AutoFair Report\nRoute: ${pickupAddress || '?'} to ${dropoffAddress || '?'}\nExpected: ₹${estimatedFare}, Actual: ₹${meterReading}\nVerdict: Fair Fare.\n\nVerified by AutoFair Mumbai.`;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className="space-y-5 max-w-xl mx-auto animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="space-y-4">
        <FlowSteps step={3} />
        <h1 className="text-[28px] font-normal leading-tight">{t('verification.title')}</h1>
      </div>

      {/* Verdict */}
      <div className={`rounded-[28px] p-6 text-center ${verdictLook.bg}`}>
        {result.verdict === 'fair'
          ? <CheckCircle className="w-12 h-12 mx-auto mb-3" aria-hidden="true" />
          : <AlertTriangle className="w-12 h-12 mx-auto mb-3" aria-hidden="true" />}
        <h2 className="text-3xl font-semibold text-inherit">{t(`verification.${verdictLook.key}`)}</h2>
        <p className="mt-2 opacity-85">
          {result.verdict === 'fair' ? 'Safe to pay' : `${result.differencePercent}% more than the official RTO fare`}
        </p>
      </div>

      {/* Expected vs meter */}
      <div className="card p-5">
        <div className="grid grid-cols-2 divide-x divide-line">
          <div className="pr-4">
            <p className="section-label">{t('verification.expectedFare')}</p>
            <p className="text-3xl font-semibold">₹{estimatedFare}</p>
          </div>
          <div className="pl-4">
            <p className="section-label">{t('verification.actualFare')}</p>
            <p className={`text-3xl font-semibold ${isOvercharged ? 'text-danger' : 'text-success'}`}>₹{meterReading}</p>
          </div>
        </div>
        <div className="mt-4 px-4 py-3 rounded-2xl bg-surface-2 flex justify-between items-center text-sm">
          <span className="text-muted-foreground">{t('verification.difference')}</span>
          <span className={`font-semibold ${isOvercharged ? 'text-danger' : 'text-success'}`}>
            {differenceSign}₹{Math.abs(result.difference).toFixed(2)} ({differenceSign}{result.differencePercent}%)
          </span>
        </div>
      </div>

      {/* What to do next */}
      <div className="space-y-3">
        {isOvercharged && (
          <button onClick={() => router.push('/complaints/new')} className="btn-dark w-full h-14">
            <FileText className="w-5 h-5" />
            {t('verification.fileComplaint')}
          </button>
        )}
        <button onClick={shareViaWhatsApp} className={`${isOvercharged ? 'btn-ghost' : 'btn-dark'} w-full h-14`}>
          <Share2 className="w-5 h-5" />
          {isOvercharged ? t('verification.shareWhatsApp') : t('history.share')}
        </button>
      </div>


      <RateRide plate={ridePlate} />
    </div>
  );
}
