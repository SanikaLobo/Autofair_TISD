'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, CheckCircle, FileText, Share2, ShieldX, X, ShieldAlert } from 'lucide-react';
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
      <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-4">
        <h2 className="font-display font-black text-2xl uppercase">No Fare Data</h2>
        <button onClick={() => router.push('/fare')} className="btn-primary">Go to Estimator</button>
      </div>
    );
  }

  const result = getVerdict(estimatedFare, meterReading);
  const isOvercharged = result.differencePercent > 10;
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
    en: "I am being overcharged. I will pay the official RTO tariff. If you force me, I will file a complaint with the traffic police and refuse to pay.",
    hi: "मुझसे ज़्यादा किराया लिया जा रहा है। मैं RTO का तय किराया ही दूंगा। अगर आपने जबरदस्ती की, तो मैं ट्रैफिक पुलिस में शिकायत करूंगा।",
    mr: "माझ्याकडून जास्त भाडे घेतले जात आहे. मी RTO ने ठरवलेले भाडेच देईन. जर तुम्ही जबरदस्ती केली, तर मी ट्रॅफिक पोलिसांकडे तक्रार करेन."
  };

  const currentLang = (i18n.language.split('-')[0] || 'en') as keyof typeof rightsText;

  return (
    <div className="space-y-6 max-w-xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="font-display text-3xl font-black uppercase mb-1">{t('verification.title')}</h1>
        <p className="text-black font-bold bg-white inline-block px-2 border-2 border-black shadow-neo-sm">
          {t('fare.estimatedRange')} vs {t('verification.actualFare')}
        </p>
      </div>

      {/* HUGE OVERCHARGED WARNING */}
      {isOvercharged ? (
        <div className="neo-card p-6 bg-danger border-[4px] border-black text-white text-center shadow-[8px_8px_0px_0px_#000] relative overflow-hidden">
          <ShieldAlert className="absolute -top-10 -right-10 w-48 h-48 opacity-20 text-black pointer-events-none" />
          <AlertTriangle className="w-16 h-16 mx-auto mb-4 text-black animate-pulse" />
          <h2 className="font-display font-black text-5xl uppercase mb-2 tracking-widest text-black drop-shadow-md">{t('verification.overcharged')}</h2>
          <p className="font-bold text-lg mb-4 bg-black text-white inline-block px-4 py-1 border-2 border-white uppercase">
            {t('sos.trigger')}
          </p>
          <div className="bg-white text-black p-4 border-[3px] border-black font-bold uppercase">
            <p>You are being charged {result.differencePercent}% more than the official RTO rate!</p>
          </div>
        </div>
      ) : (
        <div className="neo-card p-6 bg-success border-[3px] border-black text-black text-center shadow-[6px_6px_0px_0px_#000]">
          <CheckCircle className="w-16 h-16 mx-auto mb-4 text-black" />
          <h2 className="font-display font-black text-4xl uppercase mb-2">{t('verification.fair')}</h2>
          <p className="font-bold uppercase bg-white px-3 border-2 border-black inline-block">Safe to pay</p>
        </div>
      )}

      {/* Comparison Details */}
      <div className="neo-card p-4 sm:p-6 bg-white border-[3px] border-black">
        <h3 className="section-label text-xl mb-4">{t('verification.title')}</h3>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-6">
          <div className="border-2 border-black p-4 bg-surface text-center">
            <p className="font-bold uppercase text-xs mb-1">{t('verification.expectedFare')}</p>
            <p className="font-display font-black text-3xl">₹{estimatedFare}</p>
          </div>
          <div className="border-2 border-black p-4 bg-surface text-center">
            <p className="font-bold uppercase text-xs mb-1">{t('verification.actualFare')}</p>
            <p className={`font-display font-black text-3xl ${isOvercharged ? 'text-danger' : 'text-success'}`}>
              ₹{meterReading}
            </p>
          </div>
        </div>

        <div className="flex justify-between items-center p-4 border-[3px] border-black bg-surface-2 font-bold uppercase text-sm">
          <span>{t('verification.difference')}</span>
          <span className={`text-xl font-black ${isOvercharged ? 'text-danger' : 'text-success'}`}>
            {differenceSign}₹{Math.abs(result.difference).toFixed(2)} ({differenceSign}{result.differencePercent}%)
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="space-y-4">
        {isOvercharged && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button 
              onClick={() => setShowRightsModal(true)} 
              className="btn-danger h-16 text-xl shadow-[4px_4px_0px_0px_#000] uppercase font-bold"
            >
              <ShieldX className="w-6 h-6 mr-2" />
              {t('common.no')} TO PAY
            </button>
            <button 
              onClick={() => router.push('/complaints/new')} 
              className="btn-primary bg-warning text-black h-16 text-xl border-warning shadow-[4px_4px_0px_0px_#000] uppercase font-bold"
            >
              <FileText className="w-6 h-6 mr-2" />
              {t('verification.fileComplaint')}
            </button>
          </div>
        )}

        <button 
          onClick={shareViaWhatsApp} 
          className="btn-success w-full h-14 text-lg border-[3px] border-black shadow-[4px_4px_0px_0px_#000]"
        >
          <Share2 className="w-5 h-5 mr-2 text-black" />
          <span className="text-black uppercase font-bold">{isOvercharged ? t('verification.shareWhatsApp') : t('history.share')}</span>
        </button>
      </div>

      {/* Passenger Rights Modal */}
      <AnimatePresence>
        {showRightsModal && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }}
              className="neo-card w-full max-w-sm bg-white p-6 border-[4px] border-black"
            >
              <div className="flex justify-between items-start mb-6 border-b-[3px] border-black pb-4">
                <div>
                  <h3 className="font-display font-black text-2xl uppercase">Passenger Rights</h3>
                  <p className="font-bold text-sm">Read this out loud to the driver</p>
                </div>
                <button onClick={() => setShowRightsModal(false)} className="p-1 border-2 border-black hover:bg-surface-2 transition-colors">
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Language Tabs */}
              <div className="flex gap-2 mb-4">
                {(['en', 'hi', 'mr'] as const).map(lang => (
                  <button 
                    key={lang}
                    onClick={() => i18n.changeLanguage(lang)}
                    className={`flex-1 py-2 font-bold uppercase border-2 border-black transition-all ${
                      i18n.language.startsWith(lang) ? 'bg-black text-white shadow-none translate-y-[2px] translate-x-[2px]' : 'bg-surface hover:bg-surface-2 shadow-[2px_2px_0px_0px_#000]'
                    }`}
                  >
                    {lang === 'en' ? 'ENG' : lang === 'hi' ? 'हिंदी' : 'मराठी'}
                  </button>
                ))}
              </div>

              {/* Script Box */}
              <div className="bg-warning/20 p-4 border-[3px] border-black mb-6">
                <p className="font-bold text-lg leading-relaxed text-black">
                  "{rightsText[currentLang] || rightsText.en}"
                </p>
              </div>

              <button onClick={() => router.push('/complaints/new')} className="btn-danger w-full shadow-[4px_4px_0px_0px_#000] uppercase font-bold">
                {t('verification.fileComplaint')}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
