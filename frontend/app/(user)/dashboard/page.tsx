'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Calculator, Camera, FileText, TrendingUp } from 'lucide-react';
import { useAuthStore } from '@/store';
import { SOSButton } from '@/components/complaint/SOSButton';
import { useTranslation } from 'react-i18next';

export default function DashboardPage() {
  const { t } = useTranslation();
  const { user } = useAuthStore();

  const quickActions = [
    {
      href: '/fare',
      icon: Calculator,
      label: t('nav.estimateFare'),
      color: 'bg-primary',
      textColor: 'text-black',
    },
    {
      href: '/scan',
      icon: Camera,
      label: t('nav.scanMeter'),
      color: 'bg-info',
      textColor: 'text-white',
    },
    {
      href: '/complaints',
      icon: FileText,
      label: t('nav.complaints'),
      color: 'bg-white',
      textColor: 'text-black',
    },
    {
      href: '/history',
      icon: TrendingUp,
      label: t('nav.history'),
      color: 'bg-success',
      textColor: 'text-black',
    },
  ];

  const stats = [
    { label: 'Mumbai Base', value: '₹26', sub: 'First 1.5km' },
    { label: 'Per Km Rate', value: '₹17.14', sub: 'After 1.5km' },
    { label: 'Night Surcharge', value: '+25%', sub: '12AM – 5AM' },
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Welcome Banner */}
      <div className="neo-card p-6 bg-white border-[3px] border-black shadow-[6px_6px_0px_0px_#000]">
        {/* Live indicator */}
        <div className="flex items-center gap-2 mb-4">
          <div className="w-3 h-3 rounded-full bg-success border-2 border-black animate-pulse" />
          <span className="text-xs font-bold uppercase tracking-widest text-black">Mumbai Region Live</span>
        </div>

        {/* Heading */}
        <h1 className="font-display text-3xl sm:text-4xl font-black uppercase mb-3 break-words">
          {t('home.greeting')}, <span className="text-primary">{user?.name?.split(' ')[0] || t('auth.passenger')}</span>
        </h1>

        {/* Subtitle pill — full width row, black text */}
        <div className="mb-6">
          <p className="text-black font-bold bg-[#F4EBD0] inline-block px-3 py-1 border-2 border-black shadow-neo-sm">
            {t('home.subtitle')}
          </p>
        </div>

        {/* CTA button — separate row */}
        <Link
          href="/fare"
          className="btn-primary inline-flex items-center gap-2 shadow-[4px_4px_0px_0px_#000] hover:shadow-[6px_6px_0px_0px_#000]"
        >
          <Calculator className="w-5 h-5" />
          {t('fare.calculate')}
        </Link>
      </div>

      {/* SOS Quick Action */}
      <SOSButton />

      {/* Quick Action Grid */}
      <div>
        <h2 className="section-label text-xl mb-3">{t('home.quickActions')}</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {quickActions.map((action, i) => (
            <motion.div
              key={action.href}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.07 }}
            >
              <Link
                href={action.href}
                className={`neo-card ${action.color} p-5 flex flex-col items-center justify-center text-center group border-[3px] border-black min-h-[130px] hover:-translate-y-1 transition-all block`}
              >
                <div className="bg-white p-3 border-2 border-black shadow-neo-sm mb-3 group-hover:scale-110 transition-transform">
                  <action.icon className="w-6 h-6 text-black" />
                </div>
                <span className={`font-display font-black uppercase text-sm tracking-wide ${action.textColor}`}>
                  {action.label}
                </span>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Official Tariff */}
      <div>
        <h2 className="section-label text-xl mb-3">Official Tariff</h2>
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="neo-card p-5 bg-white border-[3px] border-black flex flex-col items-center justify-center text-center"
            >
              <span className="font-display text-3xl font-black text-black mb-1">{stat.value}</span>
              <span className="font-bold uppercase text-xs tracking-wider text-black mb-1">{stat.label}</span>
              <span className="text-xs font-bold text-black/60">{stat.sub}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
