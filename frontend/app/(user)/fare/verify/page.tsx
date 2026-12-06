'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, CheckCircle, FileText, MessageSquareQuote, Share2, X } from 'lucide-react';
import { FlowSteps } from '@/components/shared/FlowSteps';
import { useFareStore } from '@/store';
import { getVerdict, expectedFareFor } from '@/lib/fare';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';

export default function VerifyPage() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { estimatedFare: estimateOnly, fareInput, meterWaitingMinutes, meterReading, pickupAddress, dropoffAddress } = useFareStore();
  // Includes the waiting time entered on the scan page, when there is one
  const estimatedFare = expectedFareFor(estimateOnly, fareInput, meterWaitingMinutes);
  
  const [showRightsModal, setShowRightsModal] = useState(false);

  if (!estimatedFare || !meterReading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-4 text-center">
        <h2 className="text-2xl font-normal">No fare to check yet</h2>
        <button onClick={() => router.push('/fare')} className="btn-primary">Go to Estimator</button>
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

  const rightsText = {
    en: "I am being overcharged. I will pay the official RTO tariff. If you force me, I will file a complaint with the traffic police.",
    hi: "मुझसे ज़्यादा किराया लिया जा रहा है। मैं RTO का तय किराया ही दूंगा। अगर आपने जबरदस्ती की, तो मैं ट्रैफिक पुलिस में शिकायत करूंगा।",
    mr: "माझ्याकडून जास्त भाडे घेतले जात आहे. मी RTO ने ठरवलेले भाडेच देईन. जर तुम्ही जबरदस्ती केली, तर मी ट्रॅफिक पोलिसांकडे तक्रार करेन."
  };

  const currentLang = (i18n.language.split('-')[0] || 'en') as keyof typeof rightsText;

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
          <>
            <button onClick={() => router.push('/complaints/new')} className="btn-dark w-full h-14">
              <FileText className="w-5 h-5" />
              {t('verification.fileComplaint')}
            </button>
            <button onClick={() => setShowRightsModal(true)} className="btn-ghost w-full h-14">
              <MessageSquareQuote className="w-5 h-5" />
              {t('verification.whatToSay')}
            </button>
          </>
        )}
        <button onClick={shareViaWhatsApp} className={`${isOvercharged ? 'btn-ghost' : 'btn-dark'} w-full h-14`}>
          <Share2 className="w-5 h-5" />
          {isOvercharged ? t('verification.shareWhatsApp') : t('history.share')}
        </button>
      </div>

      {/* What to say to the driver */}
      <AnimatePresence>
        {showRightsModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] bg-black/50 flex items-end sm:items-center justify-center sm:p-4 backdrop-blur-sm"
            onClick={() => setShowRightsModal(false)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
              className="w-full sm:max-w-sm bg-surface rounded-t-[28px] sm:rounded-3xl p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]"
              role="dialog" aria-modal="true" aria-labelledby="rights-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-start gap-4 mb-5">
                <div>
                  <h3 id="rights-title" className="text-xl font-semibold">{t('verification.whatToSay')}</h3>
                  <p className="text-sm text-muted-foreground mt-1">Read this out calmly</p>
                </div>
                <button onClick={() => setShowRightsModal(false)} className="w-10 h-10 shrink-0 rounded-full bg-surface-2 flex items-center justify-center" aria-label="Close">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex gap-1 p-1 rounded-full bg-surface-2 mb-4" role="group" aria-label="Language">
                {(['en', 'hi', 'mr'] as const).map(lang => (
                  <button
                    key={lang}
                    onClick={() => i18n.changeLanguage(lang)}
                    aria-pressed={i18n.language.startsWith(lang)}
                    className={`flex-1 h-10 rounded-full text-sm font-semibold transition-colors ${
                      i18n.language.startsWith(lang) ? 'bg-ink text-white' : 'text-muted-foreground'
                    }`}
                  >
                    {lang === 'en' ? 'English' : lang === 'hi' ? 'हिंदी' : 'मराठी'}
                  </button>
                ))}
              </div>

              <blockquote className="rounded-2xl bg-primary/30 p-4 mb-5 text-lg leading-relaxed">
                “{rightsText[currentLang] || rightsText.en}”
              </blockquote>

              <button onClick={() => router.push('/complaints/new')} className="btn-dark w-full">
                {t('verification.fileComplaint')}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
