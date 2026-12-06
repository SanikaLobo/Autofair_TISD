'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard, FileText, AlertTriangle, Map,
  BarChart3, Archive, Users, LogOut, Menu, X, ShieldAlert
} from 'lucide-react';
import { useAuthStore } from '@/store';
import { authApi } from '@/lib/api';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher';
import { useSocket } from '@/app/SocketProvider';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/components/shared/Toast';
import { playAlertBeep } from '@/lib/alertSound';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout: storeLogout } = useAuthStore();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  const { socket } = useSocket();
  const queryClient = useQueryClient();
  const toast = useToast();

  // Live admin alerts: refresh data and notify when new incidents arrive over Socket.IO
  useEffect(() => {
    if (!socket) return;
    const refresh = () => queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('admin-') });
    const onSOS = (d: any) => {
      playAlertBeep(true);
      toast.error('🚨 New SOS alert', d?.userName ? `From ${d.userName}` : undefined);
      refresh();
    };
    const onComplaint = () => {
      playAlertBeep(false);
      toast.info('New complaint received');
      refresh();
    };
    socket.on('new_sos', onSOS);
    socket.on('new_complaint', onComplaint);
    socket.on('sos_updated', refresh);
    socket.on('complaint_updated', refresh);
    return () => {
      socket.off('new_sos', onSOS);
      socket.off('new_complaint', onComplaint);
      socket.off('sos_updated', refresh);
      socket.off('complaint_updated', refresh);
    };
  }, [socket]); // eslint-disable-line react-hooks/exhaustive-deps

  const adminNav = [
    { href: '/admin', icon: LayoutDashboard, label: t('nav.home'), exact: true },
    { href: '/admin/complaints', icon: FileText, label: t('nav.complaints') },
    { href: '/admin/sos', icon: AlertTriangle, label: t('nav.sos') },
    { href: '/admin/map', icon: Map, label: t('admin.map') },
    { href: '/admin/analytics', icon: BarChart3, label: t('admin.analytics') },
    { href: '/admin/archive', icon: Archive, label: t('admin.archive') },
    { href: '/admin/users', icon: Users, label: t('admin.users') },
  ];

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (user && user.role !== 'admin') {
      router.push('/dashboard');
    } else if (!user) {
      router.push('/login/admin');
    }
  }, [user, mounted, router]);

  const handleLogout = async () => {
    try { await authApi.logout(); } catch {}
    storeLogout();
    router.push('/');
  };

  if (!mounted) return null;
  if (!user || user.role !== 'admin') return null;

  return (
    <div className="min-h-screen bg-background flex font-sans">
      {/* Admin Sidebar - Desktop */}
      <aside className="hidden lg:flex flex-col fixed left-0 top-0 h-full w-64 bg-black text-white border-r-[4px] border-black z-40 shadow-[4px_0_0_0_#000]">
        <div className="flex items-center gap-3 p-6 border-b-4 border-white/20">
          <div className="w-10 h-10 bg-danger border-2 border-white flex items-center justify-center">
            <ShieldAlert className="w-6 h-6 text-white" />
          </div>
          <div>
            <span className="font-display font-black text-xl tracking-wider uppercase">AutoFair</span>
            <p className="text-xs font-bold text-danger uppercase">{t('admin.portal')}</p>
          </div>
        </div>

        <nav className="flex-1 py-6 px-4 space-y-2 overflow-y-auto">
          {adminNav.map((item) => {
            const active = item.exact ? pathname === item.href : pathname.startsWith(item.href) && item.href !== '/admin';
            const isActive = active || (item.exact && pathname === '/admin');

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-3 font-bold uppercase transition-all ${
                  isActive
                    ? 'bg-primary text-black border-2 border-primary translate-x-2'
                    : 'text-white hover:bg-white/10 border-2 border-transparent hover:border-white/20'
                }`}
              >
                <item.icon className="w-5 h-5" />
                <span className="text-sm tracking-wide">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t-4 border-white/20 p-4 space-y-4">
          <div className="flex justify-center">
             <LanguageSwitcher />
          </div>
          <div className="bg-white/10 p-3 border-2 border-white/20">
            <p className="text-xs font-black uppercase truncate text-primary">{user.name}</p>
            <p className="text-[10px] font-medium truncate opacity-70">{user.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center justify-center gap-2 w-full py-3 bg-danger border-2 border-danger font-bold uppercase text-sm hover:bg-red-700 transition-colors shadow-[2px_2px_0_0px_rgba(255,255,255,0.3)]"
          >
            <LogOut className="w-4 h-4" />
            {t('nav.logout')}
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-black text-white border-b-4 border-black px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-6 h-6 text-danger" />
          <span className="font-display font-black text-lg uppercase tracking-wider">{t('admin.portal')}</span>
        </div>
        <button onClick={() => setMenuOpen(!menuOpen)} className="p-1 border-2 border-white">
          {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </header>

      {/* Mobile Menu */}
      {menuOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black pt-20 px-4 flex flex-col">
          <div className="mb-6 flex justify-center">
            <LanguageSwitcher />
          </div>
          <nav className="flex-1 space-y-2 overflow-y-auto">
            {adminNav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 px-4 py-4 bg-white/5 border-2 border-white/20 text-white font-bold uppercase text-sm"
              >
                <item.icon className="w-5 h-5" />
                {item.label}
              </Link>
            ))}
            <button onClick={handleLogout} className="w-full mt-4 py-4 bg-danger text-white border-2 border-danger font-bold uppercase text-sm flex items-center justify-center gap-2">
              <LogOut className="w-5 h-5" />
              {t('nav.logout')}
            </button>
          </nav>
        </div>
      )}

      {/* Main Content */}
      <main className="lg:ml-64 flex-1 bg-background min-h-screen relative overflow-x-hidden">
        <div className="absolute inset-0 bg-grid-pattern opacity-50 pointer-events-none" />
        <div className="max-w-7xl mx-auto px-6 pt-24 lg:pt-8 pb-12 relative z-10">
          {children}
        </div>
      </main>
    </div>
  );
}
