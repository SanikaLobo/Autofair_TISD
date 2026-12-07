'use client';

// Reacts to the phone opening the app for a reason: an SOS gesture, the "In an auto?" / "Ride over?"
// prompts, or a home-screen widget button. Also notices when the tracker stopped itself.
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { AutoFairNative, type AppAction } from '@/lib/autofairNative';
import { isNative } from '@/lib/native';
import { startRide, endRide, syncRide } from '@/lib/ride';
import { useRideStore } from '@/store';
import { startSosCountdown } from './SosCountdown';
import { useToast } from '@/components/shared/Toast';

export function AppActions() {
  const router = useRouter();
  const toast = useToast();
  const { t } = useTranslation();

  useEffect(() => {
    if (!isNative()) return;
    syncRide();

    const onAction = async ({ action }: AppAction) => {
      if (action === 'sos') return startSosCountdown();
      if (action === 'plate') return router.push('/plate');
      if (action === 'fare') return router.push('/fare');
      if (action === 'start') {
        if (!useRideStore.getState().trip) await startRide({ startedBy: 'detected' }).catch((e) => toast.error(t('common.error'), e.message || ''));
        return router.push('/plate'); // optional: add the plate now
      }
      if (action === 'end') {
        await endRide();
        return router.push('/scan');
      }
    };
    const subs = [
      AutoFairNative.addListener('appAction', onAction),
      AutoFairNative.addListener('rideStopped', () => {
        useRideStore.getState().setTrip(null);
        toast.info(t('ride.stoppedIdle'));
      }),
    ];
    return () => { subs.forEach((s) => s.then((h) => h.remove())); };
  }, [router, toast, t]);

  return null;
}
