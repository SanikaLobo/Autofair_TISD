'use client';

// RTO command center shell: a quiet white sidebar, the page on a light grey ground.
// Live alerts arrive over Socket.IO: a new SOS beeps, shows a toast and refreshes every admin view at once.
import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, FileText, AlertTriangle, Map, BarChart3, Archive, Users, LogOut, Flag } from '@/components/icons';
import { useAuthStore } from '@/store';
import { authApi } from '@/lib/api';
import { useSocket } from '@/app/SocketProvider';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/components/shared/Toast';
import { playAlertBeep } from '@/lib/alertSound';

const NAV = [
  { href: '/admin', icon: LayoutDashboard, label: 'Overview', exact: true },
  { href: '/admin/sos', icon: AlertTriangle, label: 'SOS alerts' },
  { href: '/admin/complaints', icon: FileText, label: 'Reports' },
  { href: '/admin/offenders', icon: Flag, label: 'Repeat offenders' },
  { href: '/admin/map', icon: Map, label: 'Hotspots' },
  { href: '/admin/analytics', icon: BarChart3, label: 'Analytics' },
  { href: '/admin/archive', icon: Archive, label: 'Closed cases' },
  { href: '/admin/users', icon: Users, label: 'Passengers' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout: storeLogout } = useAuthStore();
  const [mounted, setMounted] = React.useState(false);
  const { socket } = useSocket();
  const queryClient = useQueryClient();
  const toast = useToast();

  useEffect(() => {
    if (!socket) return;
    const refresh = () => queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('admin-') });
    const onSOS = (d: any) => { playAlertBeep(true); toast.error('New SOS', d?.userName ? `${d.userName}${d.batteryPercent != null ? ` · battery ${d.batteryPercent}%` : ''}` : undefined); refresh(); };
    const onComplaint = () => { playAlertBeep(false); toast.info('New report'); refresh(); };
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

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    if (!mounted) return;
    if (user && user.role !== 'admin') router.push('/dashboard');
    else if (!user) router.push('/login/admin');
  }, [user, mounted, router]);

  const logout = async () => {
    try { await authApi.logout(); } catch {}
    storeLogout();
    router.push('/login/admin');
  };

  if (!mounted || !user || user.role !== 'admin') return null;

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed left-0 top-0 h-full w-60 bg-white border-r border-line flex flex-col z-40">
        <div className="px-6 pt-6 pb-5">
          <p className="wide text-xl font-bold">AutoFair</p>
          <p className="text-sm text-muted-foreground">RTO command center</p>
        </div>
        <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto">
          {NAV.map(({ href, icon: Icon, label, exact }) => {
            const active = exact ? pathname.replace(/\/$/, '') === href : pathname.startsWith(href);
            return (
              <Link key={href} href={href}
                className={`flex items-center gap-3 h-11 px-3 rounded-xl text-[15px] ${active ? 'bg-black text-white font-semibold' : 'text-foreground hover:bg-surface-2'}`}>
                <Icon className="w-5 h-5" /> {label}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-line">
          <p className="text-sm font-semibold truncate">{user.name}</p>
          <p className="text-xs text-muted-foreground truncate">{user.email}</p>
          <button onClick={logout} className="mt-3 h-10 w-full rounded-xl border border-line flex items-center justify-center gap-2 text-sm font-semibold hover:bg-surface-2">
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      </aside>
      <main className="pl-60">
        <div className="max-w-[1400px] mx-auto px-8 py-8">{children}</div>
      </main>
    </div>
  );
}
