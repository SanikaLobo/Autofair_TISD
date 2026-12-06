'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import dynamic from 'next/dynamic';
import { Home, Calculator, Camera, FileText, User, LogOut } from 'lucide-react';
import { useAuthStore } from '@/store';
import { authApi } from '@/lib/api';
import { SOSButton } from '@/components/complaint/SOSButton';
const LanguageSwitcher = dynamic(() => import('@/components/shared/LanguageSwitcher').then(m => m.LanguageSwitcher), { ssr: false });
import { useTranslation } from 'react-i18next';

export function Navbar() {
  const { t } = useTranslation();
  const { user, logout: storeLogout } = useAuthStore();
  const pathname = usePathname();

  const navItems = [
    { href: '/dashboard', icon: Home, label: t('nav.home') },
    { href: '/fare', icon: Calculator, label: t('nav.estimateFare') },
    { href: '/scan', icon: Camera, label: t('nav.scanMeter') },
    { href: '/complaints', icon: FileText, label: t('nav.complaints') },
    { href: '/profile', icon: User, label: t('nav.profile') },
  ];

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {}
    storeLogout();
    window.location.href = '/';
  };

  return (
    <>
      {/* Desktop Top Navbar */}
      <nav className="hidden md:flex fixed top-0 left-0 right-0 h-16 bg-white border-b-[3px] border-black z-50 items-center justify-between px-6 shadow-neo-sm">
        {/* Left: Logo */}
        <Link href="/dashboard" className="flex items-center gap-3">
          <div className="w-8 h-8 bg-primary border-2 border-black flex items-center justify-center rounded-sm">
            <span className="text-black font-display font-black text-sm">AF</span>
          </div>
          <span className="font-display font-black text-xl uppercase tracking-tight">AutoFair</span>
        </Link>

        {/* Center: Nav Links */}
        <div className="flex items-center gap-2">
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + '/');
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-4 py-2 font-bold uppercase text-sm border-2 border-transparent transition-all ${
                  active 
                    ? 'bg-primary border-black shadow-[2px_2px_0px_0px_#000]' 
                    : 'hover:border-black hover:bg-surface-2'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        {/* Right: Language + SOS / Auth */}
        <div className="flex items-center gap-4">
          <LanguageSwitcher />
          <SOSButton compact />
          {user && (
            <div className="flex items-center gap-3 border-l-2 border-black pl-4">
              <span className="font-bold text-sm uppercase">{user.name?.split(' ')[0]}</span>
              <button 
                onClick={handleLogout}
                className="w-10 h-10 bg-danger border-2 border-black flex items-center justify-center hover:shadow-[2px_2px_0px_0px_#000] hover:-translate-y-[2px] transition-all"
                title={t('nav.logout')}
              >
                <LogOut className="w-5 h-5 text-white" />
              </button>
            </div>
          )}
        </div>
      </nav>

      {/* Mobile Top Header */}
      <header className="md:hidden fixed top-0 left-0 right-0 h-14 bg-white border-b-[3px] border-black z-50 flex items-center justify-between px-4">
        <Link href="/dashboard" className="flex items-center gap-2">
          <div className="w-6 h-6 bg-primary border-2 border-black flex items-center justify-center">
            <span className="text-black font-display font-black text-xs">AF</span>
          </div>
          <span className="font-display font-black text-lg uppercase tracking-tight">AutoFair</span>
        </Link>
        <div className="flex items-center gap-2">
          <button onClick={handleLogout} className="p-2 border-2 border-black bg-surface hover:bg-danger hover:text-white transition-colors" title={t('nav.logout')}>
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>



      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-white border-t-[3px] border-black z-50 pb-safe">
        <div className="flex items-center justify-between h-full px-1">
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + '/');
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex flex-col items-center justify-center flex-1 h-full min-w-[64px]"
              >
                <div className={`flex flex-col items-center justify-center w-full h-full px-1 py-1 ${active ? 'bg-primary border-x-2 border-black border-t-2 -mt-2 rounded-t-lg' : ''}`}>
                  <item.icon className={`w-6 h-6 mb-1 ${active ? 'text-black' : 'text-muted-foreground'}`} />
                  <span className={`text-[10px] font-bold uppercase ${active ? 'text-black' : 'text-muted-foreground'}`}>
                    {item.label}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
