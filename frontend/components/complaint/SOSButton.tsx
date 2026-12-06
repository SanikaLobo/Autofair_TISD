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
}

export function SOSButton({ compact }: SOSButtonProps) {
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

  const modal = <SOSModal show={showModal} onClose={() => setShowModal(false)} onConfirm={sendSOS} reason={reason} setReason={setReason} />;

  // Top bar: a red round button, always in the same corner
  if (compact) {
    return (
      <>
        <button
          onClick={handleSOSTap}
          disabled={isSending}
          aria-label={t('sos.trigger')}
          className="h-11 min-w-11 px-3 rounded-full bg-danger text-white flex items-center justify-center gap-1.5 text-sm font-semibold shadow-[0_6px_16px_-6px_rgba(229,72,77,0.7)] active:scale-95 transition-transform disabled:opacity-60"
        >
          <AlertTriangle className="w-4 h-4" aria-hidden="true" />
          {isSending ? '…' : t('nav.sos')}
        </button>
        {modal}
      </>
    );
  }

  return (
    <>
      <button onClick={handleSOSTap} disabled={isSending} className="btn-danger w-full h-14">
        <AlertTriangle className="w-5 h-5" />
        {isSending ? t('sos.sending') : t('sos.trigger')}
      </button>
      {modal}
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
    { value: 'unsafe', label: 'Feeling unsafe' },
    { value: 'harassment', label: 'Harassment' },
    { value: 'overcharging', label: 'Severe overcharging' },
    { value: 'rash_driving', label: 'Rash driving' },
    { value: 'other', label: 'Other emergency' },
  ];

  // Drawn on <body>, so the overlay covers the whole screen (header and tab bar too),
  // not just the animated page it is opened from. On phones it slides up from the bottom.
  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            className="w-full sm:max-w-sm bg-surface rounded-t-[28px] sm:rounded-3xl p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sos-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h3 id="sos-title" className="text-xl font-semibold text-danger">{t('sos.confirmTitle')}</h3>
                <p className="text-sm text-muted-foreground mt-1">{t('sos.subtitle')}</p>
              </div>
              <button onClick={onClose} className="w-10 h-10 shrink-0 rounded-full bg-surface-2 flex items-center justify-center" aria-label={t('common.close')}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="section-label">Reason (optional)</p>
            <div className="flex flex-wrap gap-2 mb-6">
              {reasons.map((r) => (
                <button
                  key={r.value}
                  onClick={() => setReason(reason === r.value ? '' : r.value)}
                  aria-pressed={reason === r.value}
                  className={`px-4 h-10 rounded-full text-sm font-medium transition-colors ${
                    reason === r.value ? 'bg-danger text-white' : 'bg-surface-2 text-foreground'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <div className="flex gap-3">
              <button onClick={onClose} className="btn-ghost flex-1">{t('common.cancel')}</button>
              <button onClick={onConfirm} className="btn-danger flex-[1.4]">{t('sos.trigger')}</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
