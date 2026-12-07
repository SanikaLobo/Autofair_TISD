'use client';

// Navigation for the passenger app:
// - four tabs at the bottom, always visible: Home, Ride (the map), Activity, Account
// - inner screens get a slim top bar with back and SOS
import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronLeft, Clock, Home, Map, User } from '@/components/icons';
import { useTranslation } from 'react-i18next';
import { SOSButton } from '@/components/complaint/SOSButton';

const TAB_ROOTS = ['/dashboard', '/ride', '/history', '/profile'];

export function TopBar() {
  const { t } = useTranslation();
  const router = useRouter();
  const path = usePathname().replace(/\/$/, '') || '/';
  if (path === '/ride' || path === '/dashboard') return null; // these screens draw their own top
  const isTab = TAB_ROOTS.includes(path);
  return (
    <header className="fixed top-0 inset-x-0 z-50 pt-safe bg-background">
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
  const tabs = [
    { href: '/dashboard', icon: Home, label: t('nav.home') },
    { href: '/ride', icon: Map, label: t('nav.ride') },
    { href: '/history', icon: Clock, label: t('nav.activity') },
    { href: '/profile', icon: User, label: t('nav.account') },
  ];
  return (
    <nav className="fixed bottom-0 inset-x-0 z-50 pb-safe bg-white border-t border-line" aria-label="Main">
      <div className="max-w-xl mx-auto grid grid-cols-4 h-[68px]">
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
