'use client';

import React from 'react';
import { Navbar } from '@/components/shared/Navbar';
import { RequireAuth } from '@/components/shared/RequireAuth';

export default function UserLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      {/* Room for the fixed top bar and (on phones) the bottom tab bar, plus the device's safe areas */}
      <main className="min-h-screen pt-[calc(4.5rem+env(safe-area-inset-top,0px))] pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:pt-20 md:pb-8">
        <div className="max-w-7xl mx-auto px-4">
          <RequireAuth>{children}</RequireAuth>
        </div>
      </main>
    </div>
  );
}
