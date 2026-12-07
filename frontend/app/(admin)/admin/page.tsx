'use client';

// Command center overview: what needs a person right now (SOS first, with one-click "Send help"),
// the live map, and the latest reports. Data refreshes on its own and instantly on new alerts.
import React from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNowStrict } from 'date-fns';
import { Phone, Check, ChevronRight, Battery } from '@/components/icons';
import { adminApi } from '@/lib/api';
import { LiveMap } from '@/components/admin/LiveMap';
import { prettyPlate } from '@/lib/plate';
import { useToast } from '@/components/shared/Toast';

const ago = (d: string) => `${formatDistanceToNowStrict(new Date(d))} ago`;
const REASON: Record<string, string> = { unsafe: 'Feels unsafe', harassment: 'Harassment', overcharging: 'Overcharging', rash_driving: 'Rash driving', other: 'Other' };
const KIND = (c: any) => c.categories?.includes('refusal_to_go') ? 'Refused to go' : c.type === 'fare' ? 'Overcharged' : 'Misconduct';

function Stat({ label, value, alert }: { label: string; value: number | string; alert?: boolean }) {
  return (
    <div className="rounded-2xl bg-white px-5 py-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={`wide tabular text-3xl font-bold mt-1 ${alert ? 'text-danger' : ''}`}>{value}</p>
    </div>
  );
}

export default function Overview() {
  const qc = useQueryClient();
  const toast = useToast();
  const stats = useQuery({ queryKey: ['admin-analytics'], queryFn: adminApi.getAnalytics, refetchInterval: 30000 });
  const sos = useQuery({ queryKey: ['admin-sos-open'], queryFn: () => adminApi.getSOS({ limit: 20 }), refetchInterval: 8000 });
  const reports = useQuery({ queryKey: ['admin-reports-latest'], queryFn: () => adminApi.getComplaints({ limit: 8 }), refetchInterval: 15000 });
  const rides = useQuery({ queryKey: ['admin-rides'], queryFn: adminApi.getRides, refetchInterval: 10000 });

  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => adminApi.updateSOSStatus(id, { status }),
    onSuccess: (_, v) => {
      toast.success(v.status === 'acknowledged' ? 'Help sent' : 'Marked safe');
      qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('admin-') });
    },
  });

  const alerts: any[] = (sos.data?.data?.alerts || []).filter((a: any) => a.status !== 'resolved');
  const latest: any[] = reports.data?.data?.complaints || [];
  const o = stats.data?.data?.overview;
  const ridesNow = (rides.data || []).filter((r) => r.status === 'active').length;

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-[32px] leading-tight">Overview</h1>
          <p className="text-muted-foreground flex items-center gap-2 mt-1">
            <span className="w-2 h-2 rounded-full bg-success animate-pulse" aria-hidden="true" /> Live · Mumbai
          </p>
        </div>
      </header>

      <div className="grid grid-cols-4 gap-4">
        <Stat label="Open SOS" value={alerts.length} alert={alerts.length > 0} />
        <Stat label="Open reports" value={o?.pendingComplaints ?? '–'} />
        <Stat label="Rides now" value={ridesNow} />
        <Stat label="Resolved" value={o?.resolvedComplaints ?? '–'} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_400px] gap-6 items-start">
        <LiveMap />

        <section className="rounded-2xl bg-white">
          <div className="px-5 pt-4 pb-2 flex items-baseline justify-between">
            <h2 className="text-xl">Needs attention</h2>
            <Link href="/admin/sos" className="text-sm font-semibold">All SOS</Link>
          </div>
          {alerts.length === 0 && <p className="px-5 pb-5 text-muted-foreground">No open SOS alerts.</p>}
          <ul className="divide-y divide-line">
            {alerts.map((a) => (
              <li key={a._id} className="px-5 py-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold flex items-center gap-2">
                      {a.status === 'active' && <span className="w-2.5 h-2.5 rounded-full bg-danger animate-pulse shrink-0" aria-hidden="true" />}
                      <span className="truncate">{a.userId?.name || 'Passenger'}</span>
                    </p>
                    <p className="text-sm text-muted-foreground truncate">
                      {REASON[a.reason] || 'SOS'} · {a.location?.address || `${a.location?.lat?.toFixed(4)}, ${a.location?.lng?.toFixed(4)}`}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm text-muted-foreground">{ago(a.createdAt)}</p>
                    {a.batteryPercent != null && (
                      <p className={`text-sm font-semibold flex items-center justify-end gap-1 ${a.batteryPercent < 30 ? 'text-danger' : ''}`}>
                        <Battery className="w-4 h-4" /> {a.batteryPercent}%
                      </p>
                    )}
                  </div>
                </div>
                {a.status === 'active' ? (
                  <div className="grid grid-cols-[1fr_auto] gap-2">
                    <button onClick={() => setStatus.mutate({ id: a._id, status: 'acknowledged' })} disabled={setStatus.isPending}
                      className="h-11 rounded-xl bg-danger text-white font-semibold">Send help</button>
                    {a.userId?.phone && <a href={`tel:+91${a.userId.phone}`} className="h-11 px-4 rounded-xl border border-line flex items-center gap-2 font-semibold"><Phone className="w-4 h-4" /> Call</a>}
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-success flex items-center gap-1.5"><Check className="w-4 h-4" /> Help on the way</p>
                    <button onClick={() => setStatus.mutate({ id: a._id, status: 'resolved' })} className="h-9 px-3 rounded-lg border border-line text-sm font-semibold">Mark safe</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="rounded-2xl bg-white">
        <div className="px-5 pt-4 pb-2 flex items-baseline justify-between">
          <h2 className="text-xl">Latest reports</h2>
          <Link href="/admin/complaints" className="text-sm font-semibold flex items-center gap-1">All reports <ChevronRight className="w-4 h-4" /></Link>
        </div>
        <table className="w-full text-[15px]">
          <thead className="text-left text-sm text-muted-foreground">
            <tr><th className="px-5 py-2 font-medium">What</th><th className="px-5 py-2 font-medium">Auto</th><th className="px-5 py-2 font-medium">Where</th><th className="px-5 py-2 font-medium text-right">Fare</th><th className="px-5 py-2 font-medium">Status</th><th className="px-5 py-2 font-medium text-right">When</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {latest.map((c) => (
              <tr key={c._id}>
                <td className="px-5 py-3 font-semibold">{KIND(c)}</td>
                <td className="px-5 py-3 font-semibold tracking-wide whitespace-nowrap">{c.autoPlate ? prettyPlate(c.autoPlate) : '–'}</td>
                <td className="px-5 py-3 text-muted-foreground truncate max-w-[220px]">{c.location?.address || c.route?.pickup || '–'}</td>
                <td className="px-5 py-3 text-right tabular whitespace-nowrap">{c.actualFare ? `₹${c.actualFare} / ₹${c.expectedFare}` : '–'}</td>
                <td className="px-5 py-3 capitalize">{String(c.status).replace('_', ' ')}</td>
                <td className="px-5 py-3 text-right text-muted-foreground whitespace-nowrap">{ago(c.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {latest.length === 0 && <p className="px-5 pb-5 text-muted-foreground">No reports yet.</p>}
      </section>
    </div>
  );
}
