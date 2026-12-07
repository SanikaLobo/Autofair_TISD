'use client';

// Rate the auto after the ride. Ratings attach to the number plate, so the next passenger sees them.
import React, { useState } from 'react';
import { Star } from '@/components/icons';
import { useTranslation } from 'react-i18next';
import { plateApi } from '@/lib/api';
import { isPlate, normalizePlate, prettyPlate } from '@/lib/plate';
import { useToast } from '@/components/shared/Toast';
import { VoiceButton } from '@/components/shared/VoiceButton';
import { toEnglish } from '@/lib/voice';

export const GOOD_TAGS = ['used_meter', 'polite', 'safe_driving', 'clean'];
export const BAD_TAGS = ['refused_meter', 'rude', 'rash_driving', 'long_route'];

export function RateRide({ plate: initialPlate = '' }: { plate?: string }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const [plate, setPlate] = useState(initialPlate);
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const key = normalizePlate(plate);
  const toggle = (tag: string) => setTags((all) => (all.includes(tag) ? all.filter((x) => x !== tag) : [...all, tag]));

  const submit = async () => {
    setBusy(true);
    try {
      const lang = i18n.language.slice(0, 2);
      const text = comment.trim();
      await plateApi.review(key, { stars, tags, comment: text || undefined, commentLang: lang, commentEn: await toEnglish(text, lang) });
      setDone(true);
    } catch (err: any) {
      toast.error(t('common.error'), err.message || '');
    } finally {
      setBusy(false);
    }
  };

  if (done) return <div className="card p-5 text-center font-medium">{t('plate.thanks')}</div>;

  return (
    <section className="card p-5 space-y-4" aria-labelledby="rate-title">
      <div>
        <h2 id="rate-title" className="text-lg font-semibold">{t('plate.rateRide')}</h2>
        {initialPlate
          ? <p className="text-sm text-muted-foreground">{prettyPlate(key)}</p>
          : <input value={plate} onChange={(e) => setPlate(e.target.value.toUpperCase())} className="field mt-2 uppercase tracking-wider"
              placeholder="MH 02 AB 1234" aria-label={t('plate.plateNumber')} />}
      </div>

      <div className="flex justify-between" role="radiogroup" aria-label={t('plate.stars')}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} role="radio" aria-checked={stars === n} aria-label={`${n}`} onClick={() => setStars(n)}
            className="w-12 h-12 flex items-center justify-center">
            <Star className={`w-9 h-9 ${n <= stars ? 'fill-primary text-primary' : 'text-muted-foreground/40'}`} />
          </button>
        ))}
      </div>

      {stars > 0 && (
        <>
          <div className="flex flex-wrap gap-2">
            {(stars >= 4 ? GOOD_TAGS : stars <= 2 ? BAD_TAGS : [...GOOD_TAGS, ...BAD_TAGS]).map((tag) => (
              <button key={tag} onClick={() => toggle(tag)} aria-pressed={tags.includes(tag)}
                className={`h-9 px-3 rounded-full text-sm border transition-colors ${tags.includes(tag) ? 'bg-ink text-white border-ink' : 'bg-surface border-line'}`}>
                {t(`plate.tags.${tag}`)}
              </button>
            ))}
          </div>
          <div className="relative">
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={500}
              className="field h-auto py-3 pr-14" placeholder={t('plate.commentHint')} aria-label={t('plate.comment')} />
            <VoiceButton onText={(x) => setComment((c) => (c ? `${c} ${x}` : x))} />
          </div>
          <button onClick={submit} disabled={busy || !isPlate(key)} className="btn-dark w-full h-12">{t('plate.submitRating')}</button>
        </>
      )}
    </section>
  );
}
