'use client';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, X } from 'lucide-react';
import { useSOSStore, useAuthStore } from '@/store';
import { sosApi, type ApiError } from '@/lib/api';
import { queueSos, type SosPayload } from '@/lib/sosQueue';
import { useToast } from '@/components/shared/Toast';
import { useTranslation } from 'react-i18next';

interface SOSButtonProps {
  compact?: boolean;
  mini?: boolean;
}

export function SOSButton({ compact, mini }: SOSButtonProps) {
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const { isSending, setSending, setLastSent } = useSOSStore();
  const toast = useToast();
  const [showModal, setShowModal] = useState(false);
  const [reason, setReason] = useState<string>('');

  const handleSOSTap = () => {
    if (!user) {
      toast.error(t('common.error'), 'Please sign in to send SOS alerts');
      return;
    }
    setShowModal(true);
  };

  const sendSOS = async () => {
    setSending(true);
    setShowModal(false);

    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          timeout: 10000,
          enableHighAccuracy: true,
        });
      });

      let batteryPercent: number | undefined;
      try {
        const battery = await (navigator as any).getBattery?.();
        if (battery) batteryPercent = Math.round(battery.level * 100);
      } catch {}

      const payload: SosPayload = {
        clientId: crypto.randomUUID(),
        location: {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
        },
        batteryPercent,
        reason: reason || undefined,
      };

      let offline = false;
      try {
        await sosApi.send(payload);
        setLastSent(new Date());
        toast.success(t('nav.sos'), 'Admin and emergency contacts have been alerted.');
      } catch (err) {
        if (!(err as ApiError).offline) throw err;
        // No internet: keep it and send it automatically when the connection returns
        offline = true;
        queueSos(payload);
        toast.error(t('nav.sos'), 'No internet. Your SOS is saved and will be sent when you are back online. Call 112 now if you are in danger.');
      }

      const contact = user?.emergencyContacts?.[0];
      if (contact) {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const message = encodeURIComponent(
          `🚨 SOS Alert from ${user.name}!\n\nI need help. My current location:\nhttps://maps.google.com/?q=${lat},${lng}\n\nSent via AutoFair`
        );
        const phone = contact.phone.replace(/\D/g, '').slice(-10);
        // WhatsApp needs data; a text message works without it
        window.open(offline ? `sms:+91${phone}?body=${message}` : `https://wa.me/91${phone}?text=${message}`, '_blank');
      }
    } catch (error: any) {
      if (error.code === 1) {
        toast.error(t('common.error'), 'Please allow location access for SOS to work.');
      } else {
        toast.error(t('common.error'), 'Unable to send alert. Please call 112 or 100.');
      }
    } finally {
      setSending(false);
      setReason('');
    }
  };

  const buttonClass = `btn-danger hover:-translate-y-1 hover:shadow-[4px_4px_0px_0px_#000] active:translate-y-1 active:shadow-none transition-all`;

  if (mini) {
    return (
      <>
        <button
          onClick={handleSOSTap}
          disabled={isSending}
          className={`${buttonClass} w-10 h-10 p-0 flex items-center justify-center rounded-full shadow-[2px_2px_0px_0px_#000]`}
          title={t('nav.sos')}
        >
          <span className="font-black text-[10px]">SOS</span>
        </button>
        <SOSModal show={showModal} onClose={() => setShowModal(false)} onConfirm={sendSOS} reason={reason} setReason={setReason} />
      </>
    );
  }

  if (compact) {
    return (
      <>
        <button
          onClick={handleSOSTap}
          disabled={isSending}
          className={`${buttonClass} w-14 h-14 md:w-auto md:px-4 md:h-10 rounded-full md:rounded-md flex items-center justify-center shadow-[2px_2px_0px_0px_#000]`}
        >
          <AlertTriangle className="w-6 h-6 md:w-4 md:h-4 md:mr-2" />
          <span className="hidden md:inline font-bold uppercase">{isSending ? t('common.loading') : t('nav.sos')}</span>
        </button>
        <SOSModal show={showModal} onClose={() => setShowModal(false)} onConfirm={sendSOS} reason={reason} setReason={setReason} />
      </>
    );
  }

  return (
    <>
      <button
        onClick={handleSOSTap}
        disabled={isSending}
        className={`${buttonClass} w-full h-16 text-xl uppercase font-bold`}
      >
        <AlertTriangle className="w-8 h-8 mr-3" />
        {isSending ? t('complaint.submitting') : t('sos.trigger')}
      </button>
      <SOSModal show={showModal} onClose={() => setShowModal(false)} onConfirm={sendSOS} reason={reason} setReason={setReason} />
    </>
  );
}

function SOSModal({ show, onClose, onConfirm, reason, setReason }: {
  show: boolean;
  onClose: () => void;
  onConfirm: () => void;
  reason: string;
  setReason: (r: string) => void;
}) {
  const { t } = useTranslation();

  const reasons = [
    { value: 'unsafe', label: 'Feeling Unsafe' },
    { value: 'harassment', label: 'Harassment' },
    { value: 'overcharging', label: 'Severe Overcharging' },
    { value: 'rash_driving', label: 'Rash Driving' },
    { value: 'other', label: 'Other Emergency' },
  ];

  // Drawn on <body>, so the overlay covers the whole screen (header and tab bar too),
  // not just the animated page it is opened from
  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, y: 20 }}
            className="neo-card w-full max-w-sm bg-white p-6 border-[4px] border-black"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4 border-b-[3px] border-black pb-2">
              <h3 className="font-display font-black text-xl text-danger uppercase tracking-wide">
                {t('common.confirm')} SOS
              </h3>
              <button onClick={onClose} className="p-1 border-2 border-black hover:bg-surface-2 transition-colors">
                <X className="w-5 h-5 text-black" />
              </button>
            </div>

            <p className="font-bold mb-4">{t('common.confirm')}?</p>

            <div className="mb-6">
              <label className="section-label block mb-2 text-black">Reason (Optional)</label>
              <div className="grid grid-cols-2 gap-2">
                {reasons.map((r) => (
                  <button
                    key={r.value}
                    onClick={() => setReason(reason === r.value ? '' : r.value)}
                    className={`p-2 border-[3px] border-black font-bold text-xs uppercase transition-all ${
                      reason === r.value
                        ? 'bg-danger text-white shadow-none translate-y-[2px] translate-x-[2px]'
                        : 'bg-white text-black hover:bg-surface-2 shadow-[2px_2px_0px_0px_#000]'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-3 pt-4 border-t-[3px] border-black">
              <button onClick={onClose} className="btn-ghost flex-1 border-[3px] border-black text-black uppercase font-bold">
                {t('common.cancel')}
              </button>
              <button onClick={onConfirm} className="btn-danger flex-1 shadow-[2px_2px_0px_0px_#000] uppercase font-bold">
                {t('common.yes')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
