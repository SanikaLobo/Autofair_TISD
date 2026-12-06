'use client';

import React from 'react';
import { Navbar } from '@/components/shared/Navbar';

export default function UserLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      {/* 64px top nav, plus padding. Bottom nav on mobile means padding bottom. */}
      <main className="min-h-screen pt-20 pb-24 md:pb-8">
        <div className="max-w-7xl mx-auto px-4">
          {children}
        </div>
      </main>
    </div>
  );
}
