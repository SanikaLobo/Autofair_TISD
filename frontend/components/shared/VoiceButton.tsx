'use client';

// Mic button for text boxes: speak in your language, the words are added to the box.
import React, { useState } from 'react';
import { Mic } from '@/components/icons';
import { useTranslation } from 'react-i18next';
import { listen, voiceSupported } from '@/lib/voice';
import { useToast } from '@/components/shared/Toast';

export function VoiceButton({ onText }: { onText: (text: string) => void }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const [on, setOn] = useState(false);
  if (!voiceSupported()) return null;

  const start = async () => {
    setOn(true);
    try {
      const text = await listen(i18n.language.slice(0, 2));
      if (text) onText(text);
    } catch (err: any) {
      toast.error(t('voice.failed'), err.message || '');
    } finally {
      setOn(false);
    }
  };

  return (
    <button type="button" onClick={start} disabled={on} aria-label={t('voice.speak')}
      className={`absolute right-2 bottom-2 w-11 h-11 rounded-full flex items-center justify-center transition-colors ${on ? 'bg-danger text-white animate-pulse' : 'bg-surface-2'}`}>
      <Mic className="w-5 h-5" />
    </button>
  );
}
