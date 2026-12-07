'use client';

// Where and when passengers get overcharged or refused, so you know where to be careful.
import React from 'react';
import dynamic from 'next/dynamic';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { insightsApi } from '@/lib/api';

const HeatMap = dynamic(() => import('@/components/map/HeatMap'), { ssr: false, loading: () => <div className="h-[360px] card animate-pulse" /> });

const hourLabel = (h: number) => `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;

export default function HeatmapPage() {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery({ queryKey: ['heatmap'], queryFn: insightsApi.heatmap });
  const cells = data?.cells || [];
  const hours = data?.hours || Array(24).fill(0);
  const peak = Math.max(1, ...hours);

  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div>
        <h1 className="text-[28px] font-normal leading-tight">{t('heat.title')}</h1>
        <p className="text-sm text-muted-foreground">{t('heat.subtitle')}</p>
      </div>

      {isLoading ? <div className="h-[360px] card animate-pulse" /> : cells.length === 0 ? (
        <p className="card p-5 text-sm text-muted-foreground">{t('heat.empty')}</p>
      ) : (
        <>
          <HeatMap cells={cells} labels={{ overcharge: t('heat.overcharge'), refusal: t('heat.refusal'), sos: t('heat.sos') }} />

          <section className="card p-5">
            <h2 className="section-label">{t('heat.worstHours')}</h2>
            <div className="flex items-end gap-[3px] h-28" role="img" aria-label={t('heat.worstHours')}>
              {hours.map((n, h) => (
                <div key={h} className="flex-1 rounded-t bg-ink/80" style={{ height: `${Math.max(3, (n / peak) * 100)}%`, opacity: n ? 1 : 0.25 }} title={`${hourLabel(h)}: ${n}`} />
              ))}
            </div>
            <div className="flex justify-between text-[11px] text-muted-foreground mt-1">
              <span>12am</span><span>6am</span><span>12pm</span><span>6pm</span><span>11pm</span>
            </div>
          </section>

          <ul className="card divide-y divide-line px-4">
            {cells.slice(0, 5).map((c) => (
              <li key={`${c.lat},${c.lng}`} className="py-3 flex justify-between text-sm">
                <span className="font-mono text-muted-foreground">{c.lat.toFixed(3)}, {c.lng.toFixed(3)}</span>
                <span className="font-semibold">{c.total} {t('heat.reports')}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
