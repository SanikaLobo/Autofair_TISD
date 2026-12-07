'use client';

// Navigation for the passenger app:
// - three tabs at the bottom: Ride (the map), Activity, Account
// - inner screens get a slim top bar with back and SOS
// While a trip is being planned or a ride is on, the home sheet needs the space, so the tabs hide there.
import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronLeft, Clock, Map, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SOSButton } from '@/components/complaint/SOSButton';
import { usePlan, useRideStore } from '@/store';

const TAB_ROOTS = ['/dashboard', '/history', '/profile'];

export function TopBar() {
  const { t } = useTranslation();
  const router = useRouter();
  const path = usePathname().replace(/\/$/, '') || '/';
  if (path === '/dashboard') return null; // the map screen floats its own buttons
  const isTab = TAB_ROOTS.includes(path);
  return (
    <header className="fixed top-0 inset-x-0 z-50 pt-safe bg-background/90 backdrop-blur-md">
      <div className="max-w-xl mx-auto h-14 flex items-center justify-between px-3">
        {isTab ? <span className="w-11" /> : (
          <button onClick={() => router.back()} className="w-11 h-11 flex items-center justify-center rounded-full active:bg-muted" aria-label={t('nav.back')}>
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}
        <SOSButton compact />
      </div>
    </header>
  );
}

export function TabBar() {
  const { t } = useTranslation();
  const path = usePathname().replace(/\/$/, '') || '/';
  const planning = !!usePlan((s) => s.drop);
  const riding = !!useRideStore((s) => s.trip);
  if (path === '/dashboard' && (planning || riding)) return null;

  const tabs = [
    { href: '/dashboard', icon: Map, label: t('nav.ride') },
    { href: '/history', icon: Clock, label: t('nav.activity') },
    { href: '/profile', icon: User, label: t('nav.account') },
  ];
  return (
    <nav className="fixed bottom-0 inset-x-0 z-50 pb-safe bg-white border-t border-line" aria-label="Main">
      <div className="max-w-xl mx-auto grid grid-cols-3 h-[68px]">
        {tabs.map(({ href, icon: Icon, label }) => {
          const active = path === href || path.startsWith(href + '/');
          return (
            <Link key={href} href={href} aria-current={active ? 'page' : undefined} className="flex flex-col items-center justify-center gap-1">
              <Icon className={`w-6 h-6 ${active ? 'text-black' : 'text-muted-foreground'}`} strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
              <span className={`text-xs ${active ? 'font-bold' : 'text-muted-foreground'}`}>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
