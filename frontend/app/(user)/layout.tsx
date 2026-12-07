'use client';

import React from 'react';
import { Navbar } from '@/components/shared/Navbar';
import { RequireAuth } from '@/components/shared/RequireAuth';
import { RideBar } from '@/components/ride/RideBar';
import { SosCountdown } from '@/components/ride/SosCountdown';
import { AppActions } from '@/components/ride/AppActions';

export default function UserLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <AppActions />
      <SosCountdown />
      {/* Room for the fixed top bar and the bottom tab bar, plus the device's safe areas */}
      <main className="min-h-screen pt-[calc(4.5rem+env(safe-area-inset-top,0px))] pb-[calc(7rem+env(safe-area-inset-bottom,0px))]">
        <div className="max-w-xl mx-auto px-4">
          <RequireAuth><RideBar />{children}</RequireAuth>
        </div>
      </main>
    </div>
  );
}
