'use client';

// Home: who you are and the official tariff (yellow card), the two main jobs, and recent checks.
import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ArrowUpRight, Calculator, Camera, FileText, Flame, ScanLine } from 'lucide-react';
import { RefusalButton } from '@/components/ride/RefusalButton';
import { useAuthStore } from '@/store';
import { userApi } from '@/lib/api';
import { useTranslation } from 'react-i18next';

const VERDICT_PILL: Record<string, string> = {
  fair: 'pill-green',
  slightly_high: 'pill-amber',
  suspicious: 'pill-red',
  likely_overcharged: 'pill-red',
};
const VERDICT_KEY: Record<string, string> = {
  fair: 'fair',
  slightly_high: 'slightlyHigh',
  suspicious: 'suspicious',
  likely_overcharged: 'overcharged',
};

export default function DashboardPage() {
  const { t } = useTranslation();
  const { user } = useAuthStore();

  // Same query as the History screen, so opening History afterwards is instant
  const { data } = useQuery({
    queryKey: ['ride-history'],
    queryFn: () => userApi.getRideHistory({ page: 1, limit: 20 }),
  });
  const history: any[] = data?.data?.history || [];
  const recent = history.slice(0, 3);

  const tariff = [
    { value: '₹26', label: t('home.first') },
    { value: '₹17.14', label: t('home.perKm') },
    { value: '+25%', label: t('home.night') },
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
      {/* Greeting and the official tariff */}
      <section className="rounded-[32px] bg-primary p-5 pb-5 sm:p-7">
        <h1 className="text-[28px] sm:text-4xl font-normal leading-tight">
          {t('home.greeting')}, {user?.name?.split(' ')[0] || t('auth.passenger')}
        </h1>
        <p className="text-sm text-foreground/70 mt-1">{t('home.subtitle')}</p>

        <div className="mt-5 rounded-3xl bg-surface p-4 sm:p-5">
          <p className="text-sm font-medium mb-3">{t('home.tariff')} · Mumbai</p>
          <div className="grid grid-cols-3 divide-x divide-line">
            {tariff.map((item) => (
              <div key={item.value} className="px-2 first:pl-0 last:pr-0 min-w-0">
                <p className="text-xl sm:text-2xl font-semibold">{item.value}</p>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground leading-snug mt-0.5">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* The two main jobs */}
      <section>
        <h2 className="section-label">{t('home.quickActions')}</h2>
        <Link href="/plate" className="card p-5 mb-3 flex items-center gap-4 active:scale-[0.98] transition-transform">
          <span className="w-11 h-11 rounded-2xl bg-primary flex items-center justify-center shrink-0">
            <ScanLine className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block font-semibold text-lg leading-tight">{t('home.checkAuto')}</span>
            <span className="block text-xs text-muted-foreground mt-0.5">{t('home.checkAutoHint')}</span>
          </span>
        </Link>
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <Link href="/fare" className="card-dark p-5 min-h-[176px] flex flex-col active:scale-[0.98] transition-transform">
            <span className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center">
              <Calculator className="w-5 h-5" aria-hidden="true" />
            </span>
            <span className="mt-auto text-primary font-semibold text-lg leading-tight">{t('nav.checkFare')}</span>
            <span className="text-xs text-white/60 mt-1">{t('home.checkFareHint')}</span>
          </Link>
          <Link href="/scan" className="card p-5 min-h-[176px] flex flex-col active:scale-[0.98] transition-transform">
            <span className="w-11 h-11 rounded-2xl bg-surface-2 flex items-center justify-center">
              <Camera className="w-5 h-5" aria-hidden="true" />
            </span>
            <span className="mt-auto font-semibold text-lg leading-tight">{t('nav.scanMeter')}</span>
            <span className="text-xs text-muted-foreground mt-1">{t('home.scanHint')}</span>
          </Link>
        </div>
        <RefusalButton className="btn-ghost w-full h-12 mt-3" />
        <Link href="/heatmap" className="mt-3 flex items-center gap-3 px-1 py-2 text-sm font-medium">
          <Flame className="w-5 h-5 text-danger" aria-hidden="true" /> {t('heat.link')}
          <ArrowUpRight className="w-4 h-4 ml-auto text-muted-foreground" aria-hidden="true" />
        </Link>
      </section>

      {/* Recent checks */}
      <section>
        <h2 className="section-label">
          {t('home.recent')} {history.length > 0 && <span className="count">{history.length}</span>}
        </h2>
        {recent.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('home.noRecent')}</p>
        ) : (
          <ul className="card divide-y divide-line px-4">
            {recent.map((entry) => {
              const Icon = entry.complaintId ? FileText : entry.scanId ? Camera : Calculator;
              const title = entry.route?.dropoff
                ? `${entry.route.pickup?.split(',')[0] || '?'} → ${entry.route.dropoff.split(',')[0]}`
                : entry.complaintId ? t('complaint.title') : t('nav.estimateFare');
              return (
                <li key={entry._id} className="flex items-center gap-3 py-3.5">
                  <span className="w-10 h-10 rounded-full bg-surface-2 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{title}</p>
                    <p className="text-xs text-muted-foreground">{format(new Date(entry.createdAt), 'dd MMM, hh:mm a')}</p>
                  </div>
                  <div className="text-right shrink-0">
                    {entry.totalFare != null && <p className="text-sm font-semibold">₹{entry.totalFare}</p>}
                    {entry.verdict && (
                      <span className={`${VERDICT_PILL[entry.verdict] || 'pill'} mt-1`}>{t(`verification.${VERDICT_KEY[entry.verdict] || 'verdict'}`)}</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {history.length > 0 && (
          <div className="flex justify-center mt-3">
            <Link href="/history" className="pill h-8 px-4 gap-1 bg-surface shadow-soft">
              {t('home.seeAll')} <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
