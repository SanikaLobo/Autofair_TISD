'use client';

// Home: everything one tap away. Where to (fair fare), check an auto, scan the meter, report a driver,
// the official tariff, your ride if one is on, and your recent checks.
import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Ban, Camera, ChevronRight, Flame, Flag, IndianRupee, ScanLine, Search, ShieldCheck, UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuthStore, useRideStore } from '@/store';
import { userApi } from '@/lib/api';
import { prettyPlate } from '@/lib/plate';
import { SOSButton } from '@/components/complaint/SOSButton';
import { QuickReport } from '@/components/home/QuickReport';

const VERDICT: Record<string, string> = { fair: 'bg-success text-white', slightly_high: 'bg-warning', suspicious: 'bg-[#F97316] text-white', likely_overcharged: 'bg-danger text-white' };
const VERDICT_KEY: Record<string, string> = { fair: 'fair', slightly_high: 'slightlyHigh', suspicious: 'suspicious', likely_overcharged: 'overcharged' };

export default function Dashboard() {
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const { trip } = useRideStore();
  const [reporting, setReporting] = useState(false);
  const { data } = useQuery({ queryKey: ['ride-history'], queryFn: () => userApi.getRideHistory({ page: 1, limit: 5 }) });
  const recent: any[] = (data?.data?.history || []).slice(0, 3);
  const first = user?.name?.split(' ')[0] || '';
  const contacts = user?.emergencyContacts?.length || 0;

  return (
    <div className="space-y-5 -mt-12">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-muted-foreground">{t('dash.hello')}</p>
          <h1 className="text-[30px] leading-tight">{first || t('auth.passenger')}</h1>
        </div>
        <SOSButton compact />
      </header>

      {trip && (
        <Link href="/ride" className="flex items-center gap-3 rounded-2xl bg-black text-white p-4">
          <span className="w-3 h-3 rounded-full bg-success animate-pulse shrink-0" aria-hidden="true" />
          <span className="flex-1 min-w-0">
            <span className="block font-bold text-primary">{t('ride.onRide')}</span>
            <span className="block text-sm text-white/70 truncate">{trip.plate ? prettyPlate(trip.plate) : t('dash.tapToOpen')}</span>
          </span>
          <ChevronRight className="w-5 h-5" />
        </Link>
      )}

      {/* The main job */}
      <Link href="/ride?search=1" className="block rounded-3xl bg-primary p-5 relative overflow-hidden">
        <p className="font-semibold">{t('dash.knowFare')}</p>
        <div className="mt-3 h-14 rounded-2xl bg-white flex items-center gap-3 px-4">
          <Search className="w-5 h-5" aria-hidden="true" />
          <span className="text-lg font-semibold wide">{t('home.whereTo')}</span>
        </div>
      </Link>

      <div className="grid grid-cols-2 gap-3">
        <Link href="/plate" className="h-[104px] rounded-2xl bg-white p-4 flex flex-col justify-between">
          <ScanLine className="w-6 h-6" aria-hidden="true" />
          <span><span className="block font-bold">{t('home.checkAuto')}</span><span className="block text-xs text-muted-foreground">{t('dash.checkAutoHint')}</span></span>
        </Link>
        <Link href="/scan" className="h-[104px] rounded-2xl bg-black text-white p-4 flex flex-col justify-between">
          <Camera className="w-6 h-6 text-primary" aria-hidden="true" />
          <span><span className="block font-bold">{t('nav.scanMeter')}</span><span className="block text-xs text-white/60">{t('dash.scanHint')}</span></span>
        </Link>
        <button onClick={() => setReporting(true)} className="h-[104px] rounded-2xl bg-white p-4 flex flex-col justify-between text-left">
          <Ban className="w-6 h-6 text-danger" aria-hidden="true" />
          <span><span className="block font-bold">{t('dash.report')}</span><span className="block text-xs text-muted-foreground">{t('dash.reportHint')}</span></span>
        </button>
        <Link href="/ride?hot=1" className="h-[104px] rounded-2xl bg-white p-4 flex flex-col justify-between">
          <Flame className="w-6 h-6 text-[#F97316]" aria-hidden="true" />
          <span><span className="block font-bold">{t('home.hotspots')}</span><span className="block text-xs text-muted-foreground">{t('dash.hotHint')}</span></span>
        </Link>
      </div>

      {/* Official tariff */}
      <section className="rounded-2xl bg-white p-4">
        <p className="font-bold">{t('dash.tariff')}</p>
        <div className="grid grid-cols-3 mt-3 divide-x divide-line">
          {[['₹26', t('dash.first')], ['₹17.14', t('dash.perKm')], ['+25%', t('dash.night')]].map(([v, l]) => (
            <div key={v} className="px-3 first:pl-0">
              <p className="wide tabular text-xl font-bold">{v}</p>
              <p className="text-xs text-muted-foreground leading-snug">{l}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Safety */}
      <Link href="/profile" className="flex items-center gap-3 rounded-2xl bg-white p-4">
        {contacts ? <ShieldCheck className="w-6 h-6 text-success shrink-0" /> : <UserPlus className="w-6 h-6 text-danger shrink-0" />}
        <span className="flex-1">
          <span className="block font-bold">{contacts ? t('dash.contactsSet', { count: contacts }) : t('dash.addContacts')}</span>
          <span className="block text-xs text-muted-foreground">{t('dash.contactsHint')}</span>
        </span>
        <ChevronRight className="w-5 h-5 text-muted-foreground" />
      </Link>

      {recent.length > 0 && (
        <section>
          <div className="flex items-baseline justify-between mb-2">
            <h2 className="text-lg">{t('dash.recent')}</h2>
            <Link href="/history" className="text-sm font-semibold">{t('home.seeAll')}</Link>
          </div>
          <ul className="rounded-2xl bg-white divide-y divide-line">
            {recent.map((e) => (
              <li key={e._id} className="flex items-center gap-3 px-4 py-3">
                <span className="w-10 h-10 rounded-full bg-surface-2 flex items-center justify-center shrink-0">
                  {e.complaintId ? <Flag className="w-4 h-4" /> : <IndianRupee className="w-4 h-4" />}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold truncate">{e.complaintId ? t('activity.reported') : e.route?.dropoff ? `${t('activity.to')} ${e.route.dropoff.split(',')[0]}` : t('activity.fareCheck')}</span>
                  <span className="block text-xs text-muted-foreground">{format(new Date(e.createdAt), 'd MMM, h:mm a')}</span>
                </span>
                {e.verdict && VERDICT[e.verdict] && <span className={`px-2 py-0.5 rounded-md text-xs font-semibold ${VERDICT[e.verdict]}`}>{t(`verification.${VERDICT_KEY[e.verdict]}`)}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <QuickReport open={reporting} onClose={() => setReporting(false)} initial="overcharging" />
    </div>
  );
}
