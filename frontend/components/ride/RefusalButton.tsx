'use client';

// One tap: "this driver refused to go". Sends the plate (if known) and where it happened.
import React, { useState } from 'react';
import { Ban } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { plateApi } from '@/lib/api';
import { quickFix } from '@/lib/location';
import { useToast } from '@/components/shared/Toast';

export function RefusalButton({ plate, className = 'btn-ghost w-full h-14' }: { plate?: string; className?: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');

  const report = async () => {
    setState('sending');
    try {
      const fix = await quickFix();
      await plateApi.refusal({ plate: plate || undefined, location: fix ? { lat: fix.position[0], lng: fix.position[1] } : undefined });
      setState('sent');
      toast.success(t('plate.refusalSent'), t('plate.refusalSentHint'));
    } catch (err: any) {
      setState('idle');
      toast.error(t('common.error'), err.message || '');
    }
  };

  return (
    <button onClick={report} disabled={state !== 'idle'} className={className}>
      <Ban className="w-5 h-5" aria-hidden="true" />
      {state === 'sent' ? t('plate.refusalSent') : t('plate.refused')}
    </button>
  );
}
