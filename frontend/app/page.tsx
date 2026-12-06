'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store';
import { IS_MOBILE_BUILD } from '@/lib/platform';
import { motion } from 'framer-motion';
import { User, ShieldAlert, ArrowRight } from 'lucide-react';

export default function RoleSelectScreen() {
  const router = useRouter();
  const { user } = useAuthStore();

  // The phone app is for passengers: skip this screen once signed in
  useEffect(() => {
    if (IS_MOBILE_BUILD && user && user.role !== 'admin') router.replace('/dashboard');
  }, [user, router]);

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4 relative overflow-hidden">
      {/* Background Grid Pattern */}
      <div className="absolute inset-0 bg-grid-pattern opacity-50 pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-3xl relative z-10"
      >
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-primary border-[3px] border-black shadow-neo rounded-lg mb-6">
            <span className="text-black font-display font-bold text-2xl">AF</span>
          </div>
          <h1 className="font-display text-4xl md:text-6xl font-black mb-4 uppercase tracking-tight">
            AutoFair
          </h1>
          <p className="text-lg md:text-xl font-bold bg-white inline-block px-4 py-2 border-2 border-black shadow-neo-sm">
            Select Your Role to Continue
          </p>
        </div>

        <div className={`grid gap-6 ${IS_MOBILE_BUILD ? 'max-w-md mx-auto' : 'md:grid-cols-2'}`}>
          {/* Passenger Role */}
          <Link href="/login/user" className="group">
            <motion.div
              whileHover={{ y: -4, x: -4 }}
              whileTap={{ y: 2, x: 2, boxShadow: "0px 0px 0px 0px #000" }}
              className="neo-card p-8 h-full bg-white flex flex-col items-center text-center transition-all"
            >
              <div className="w-20 h-20 bg-success border-[3px] border-black shadow-neo-sm flex items-center justify-center rounded-full mb-6 group-hover:scale-110 transition-transform">
                <User className="w-10 h-10 text-black" />
              </div>
              <h2 className="font-display text-2xl font-bold mb-3 uppercase">Passenger</h2>
              <p className="font-medium text-muted-foreground mb-6">
                Estimate fares, verify meter readings, and report misconduct safely.
              </p>
              <div className="mt-auto flex items-center gap-2 font-bold uppercase tracking-wider text-sm">
                Continue as Passenger <ArrowRight className="w-4 h-4" />
              </div>
            </motion.div>
          </Link>

          {/* Admin Role (web only: the admin panel is not part of the phone app) */}
          {!IS_MOBILE_BUILD && (
          <Link href="/login/admin" className="group">
            <motion.div
              whileHover={{ y: -4, x: -4 }}
              whileTap={{ y: 2, x: 2, boxShadow: "0px 0px 0px 0px #000" }}
              className="neo-card p-8 h-full bg-white flex flex-col items-center text-center transition-all"
            >
              <div className="w-20 h-20 bg-danger border-[3px] border-black shadow-neo-sm flex items-center justify-center rounded-full mb-6 group-hover:scale-110 transition-transform">
                <ShieldAlert className="w-10 h-10 text-white" />
              </div>
              <h2 className="font-display text-2xl font-bold mb-3 uppercase">RTO Admin</h2>
              <p className="font-medium text-muted-foreground mb-6">
                Monitor SOS alerts, resolve complaints, and track fraud hotspots.
              </p>
              <div className="mt-auto flex items-center gap-2 font-bold uppercase tracking-wider text-sm text-danger">
                Continue as Admin <ArrowRight className="w-4 h-4" />
              </div>
            </motion.div>
          </Link>
          )}
        </div>
      </motion.div>
    </div>
  );
}
