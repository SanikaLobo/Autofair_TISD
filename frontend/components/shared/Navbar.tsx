'use client';

// One navigation for the whole passenger app:
// - top bar: back (on inner screens) or the logo, language, and SOS, always in the same place
// - bottom bar (phones): Home, History, [Check fare], Complaints, Profile.
//   "Check fare" is the main job, so it is the large raised button in the middle.
// Signing out lives on the Profile screen, away from the buttons people tap often.
import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { ChevronLeft, Clock, FileText, Home, IndianRupee, User } from 'lucide-react';
import { SOSButton } from '@/components/complaint/SOSButton';
import { useTranslation } from 'react-i18next';
const LanguageSwitcher = dynamic(() => import('@/components/shared/LanguageSwitcher').then(m => m.LanguageSwitcher), { ssr: false });

// Screens reached from another screen get a back button instead of the logo
const INNER_SCREENS = ['/scan', '/fare/verify', '/complaints/new'];

export function Navbar() {
  const { t } = useTranslation();
  const pathname = usePathname().replace(/\/$/, '') || '/';
  const router = useRouter();

  const isActive = (href: string) =>
    href === '/fare'
      ? ['/fare', '/scan'].some((p) => pathname === p || pathname.startsWith(p + '/')) // the whole fare check flow
      : pathname === href || pathname.startsWith(href + '/');

  const tabs = [
    { href: '/dashboard', icon: Home, label: t('nav.home') },
    { href: '/history', icon: Clock, label: t('nav.history') },
    { href: '/fare', icon: IndianRupee, label: t('nav.checkFare'), main: true },
    { href: '/complaints', icon: FileText, label: t('nav.complaints') },
    { href: '/profile', icon: User, label: t('nav.profile') },
  ];

  const inner = INNER_SCREENS.includes(pathname);

  return (
    <>
      {/* Top bar (all screen sizes) */}
      <header className="fixed top-0 left-0 right-0 z-50 pt-safe bg-background/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto h-16 flex items-center justify-between gap-2 px-4">
          {inner ? (
            <button
              onClick={() => router.back()}
              className="w-11 h-11 -ml-2 flex items-center justify-center rounded-full active:bg-muted"
              aria-label={t('nav.back')}
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
          ) : (
            <Link href="/dashboard" className="flex items-center gap-2 shrink-0" aria-label="AutoFair home">
              <span className="w-9 h-9 rounded-full bg-primary flex items-center justify-center text-xs font-semibold">AF</span>
              <span className="hidden min-[400px]:inline text-xs font-semibold uppercase tracking-[0.18em]">AutoFair</span>
            </Link>
          )}

          {/* Desktop: the same five places, as text links */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Main">
            {tabs.map((tab) => (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={isActive(tab.href) ? 'page' : undefined}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                  isActive(tab.href) ? 'bg-ink text-white' : 'text-muted-foreground hover:text-foreground hover:bg-surface'
                }`}
              >
                {tab.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <LanguageSwitcher compact />
            <SOSButton compact />
          </div>
        </div>
      </header>

      {/* Bottom bar (phones) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 pb-safe bg-surface rounded-t-[28px] shadow-[0_-8px_30px_-12px_rgba(28,27,25,0.18)]" aria-label="Main">
        <div className="grid grid-cols-5 h-[68px] items-end pb-2">
          {tabs.map((tab) => {
            const active = isActive(tab.href);
            if (tab.main) {
              return (
                <Link key={tab.href} href={tab.href} aria-current={active ? 'page' : undefined} className="flex flex-col items-center gap-1 -mt-8">
                  <span className={`w-16 h-16 rounded-full flex items-center justify-center ring-[6px] ring-background shadow-lift ${active ? 'bg-ink text-primary' : 'bg-primary text-foreground'}`}>
                    <tab.icon className="w-7 h-7" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-semibold leading-none">{tab.label}</span>
                </Link>
              );
            }
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className="flex flex-col items-center justify-end gap-1 h-full min-w-0 px-1"
              >
                <tab.icon className={`w-6 h-6 ${active ? 'text-foreground' : 'text-muted-foreground/70'}`} aria-hidden="true" />
                <span className={`w-full truncate text-center text-[11px] leading-none ${active ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>
                  {tab.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
