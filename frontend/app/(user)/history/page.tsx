'use client';

// Activity: every fare check and every report, newest first.
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Flag, IndianRupee, Plus } from '@/components/icons';
import { useTranslation } from 'react-i18next';
import { userApi } from '@/lib/api';
import { prettyPlate } from '@/lib/plate';
import { QuickReport } from '@/components/home/QuickReport';

const VERDICT: Record<string, { key: string; cls: string }> = {
  fair: { key: 'fair', cls: 'bg-success text-white' },
  slightly_high: { key: 'slightlyHigh', cls: 'bg-warning text-black' },
  suspicious: { key: 'suspicious', cls: 'bg-[#F97316] text-white' },
  likely_overcharged: { key: 'overcharged', cls: 'bg-danger text-white' },
  overcharged: { key: 'overcharged', cls: 'bg-danger text-white' },
};

export default function ActivityPage() {
  const { t } = useTranslation();
  const [reporting, setReporting] = useState(false);
  const { data, isLoading, refetch } = useQuery({ queryKey: ['ride-history'], queryFn: () => userApi.getRideHistory({ page: 1, limit: 30 }) });
  const items: any[] = data?.data?.history || [];

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <h1 className="text-[30px] leading-tight">{t('activity.title')}</h1>
        <button onClick={() => setReporting(true)} className="h-10 px-4 rounded-full bg-black text-white text-sm font-semibold flex items-center gap-1.5">
          <Plus className="w-4 h-4" /> {t('activity.report')}
        </button>
      </div>

      {isLoading && <div className="h-40 rounded-2xl bg-white animate-pulse" />}
      {!isLoading && items.length === 0 && (
        <div className="rounded-2xl bg-white p-6">
          <p className="font-semibold">{t('activity.empty')}</p>
          <p className="text-muted-foreground mt-1">{t('activity.emptyHint')}</p>
        </div>
      )}

      <QuickReport open={reporting} onClose={() => { setReporting(false); refetch(); }} initial="overcharging" />

      <ul className="rounded-2xl bg-white divide-y divide-line">
        {items.map((e) => {
          const v = e.verdict && VERDICT[e.verdict];
          const report = !!e.complaintId;
          const route = e.route?.dropoff ? `${t('activity.to')} ${e.route.dropoff.split(',')[0]}` : null;
          return (
            <li key={e._id} className="flex items-center gap-3 px-4 py-4">
              <span className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${report ? 'bg-danger/10 text-danger' : 'bg-surface-2'}`}>
                {report ? <Flag className="w-5 h-5" /> : <IndianRupee className="w-5 h-5" />}
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-semibold truncate">{report ? t('activity.reported') : route || t('activity.fareCheck')}</p>
                <p className="text-sm text-muted-foreground truncate">
                  {format(new Date(e.createdAt), 'd MMM, h:mm a')}{e.plate ? ` · ${prettyPlate(e.plate)}` : ''}
                </p>
              </div>
              <div className="text-right shrink-0">
                {e.totalFare != null && <p className="font-bold tabular">₹{e.totalFare}</p>}
                {v && <span className={`inline-block mt-1 px-2 py-0.5 rounded-md text-xs font-semibold ${v.cls}`}>{t(`verification.${v.key}`)}</span>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
