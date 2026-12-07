'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { TopBar, TabBar } from '@/components/shared/Navbar';
import { RequireAuth } from '@/components/shared/RequireAuth';
import { SosCountdown } from '@/components/ride/SosCountdown';
import { AppActions } from '@/components/ride/AppActions';

export default function UserLayout({ children }: { children: React.ReactNode }) {
  const fullBleed = (usePathname().replace(/\/$/, '') || '/') === '/ride'; // the map fills the screen
  return (
    <div className="min-h-screen bg-background">
      <TopBar />
      <AppActions />
      <SosCountdown />
      {fullBleed ? <RequireAuth>{children}</RequireAuth> : (
        <main className="min-h-screen pt-[calc(4rem+env(safe-area-inset-top,0px))] pb-[calc(6rem+env(safe-area-inset-bottom,0px))]">
          <div className="max-w-xl mx-auto px-5">
            <RequireAuth>{children}</RequireAuth>
          </div>
        </main>
      )}
      <TabBar />
    </div>
  );
}
