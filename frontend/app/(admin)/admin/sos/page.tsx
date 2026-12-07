'use client';

// SOS alerts: open ones first, each with who, where, battery and one-click "Send help".
import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format, formatDistanceToNowStrict } from 'date-fns';
import { Battery, Check, MapPin, Phone } from '@/components/icons';
import { adminApi } from '@/lib/api';
import { useToast } from '@/components/shared/Toast';

const REASON: Record<string, string> = { unsafe: 'Feels unsafe', harassment: 'Harassment', overcharging: 'Severe overcharging', rash_driving: 'Rash driving', other: 'Other emergency' };
const STATE: Record<string, [string, string]> = { active: ['Needs help', 'bg-danger text-white'], acknowledged: ['Help on the way', 'bg-primary text-black'], resolved: ['Safe', 'bg-surface-2 text-foreground'] };

export default function AdminSOSPage() {
  const toast = useToast();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['admin-sos-list'], queryFn: () => adminApi.getSOS({ limit: 50 }), refetchInterval: 8000 });
  const set = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => adminApi.updateSOSStatus(id, { status }),
    onSuccess: (_, v) => {
      toast.success(v.status === 'acknowledged' ? 'Help sent' : v.status === 'resolved' ? 'Marked safe' : 'Alert reopened');
      qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('admin-') });
    },
    onError: (e: any) => toast.error('Could not update the alert', e.message),
  });
  const order = { active: 0, acknowledged: 1, resolved: 2 } as Record<string, number>;
  const alerts: any[] = [...(data?.data?.alerts || [])].sort((a, b) => (order[a.status] ?? 3) - (order[b.status] ?? 3) || b.createdAt.localeCompare(a.createdAt));
  const open = alerts.filter((a) => a.status !== 'resolved').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[32px] leading-tight">SOS alerts</h1>
        <p className="text-muted-foreground mt-1">{isLoading ? 'Loading…' : open ? `${open} open · ${alerts.length} in total` : 'No open alerts'}</p>
      </div>

      <section className="rounded-2xl bg-white overflow-hidden">
        <ul className="divide-y divide-line">
          {alerts.map((a) => {
            const [label, cls] = STATE[a.status] || STATE.resolved;
            const maps = `https://www.google.com/maps?q=${a.location?.lat},${a.location?.lng}`;
            return (
              <li key={a._id} className="px-6 py-5 grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_120px_auto] gap-6 items-center">
                <div className="min-w-0">
                  <div className="flex items-center gap-3">
                    <p className="text-lg font-bold truncate">{a.userId?.name || 'Passenger'}</p>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${cls}`}>{label}</span>
                  </div>
                  <p className="text-muted-foreground mt-0.5">{REASON[a.reason] || 'Needs help'} · {format(new Date(a.createdAt), 'd MMM, h:mm a')} ({formatDistanceToNowStrict(new Date(a.createdAt))} ago)</p>
                </div>
                <a href={maps} target="_blank" rel="noreferrer" className="min-w-0 flex items-center gap-2 hover:underline">
                  <MapPin className="w-5 h-5 shrink-0" />
                  <span className="truncate">{a.location?.address || `${a.location?.lat?.toFixed(4)}, ${a.location?.lng?.toFixed(4)}`}</span>
                </a>
                <p className={`flex items-center gap-1.5 font-semibold ${a.batteryPercent != null && a.batteryPercent < 30 ? 'text-danger' : ''}`}>
                  <Battery className="w-5 h-5" /> {a.batteryPercent != null ? `${a.batteryPercent}%` : '–'}
                </p>
                <div className="flex gap-2 justify-end">
                  {a.userId?.phone && <a href={`tel:+91${a.userId.phone}`} className="h-11 px-4 rounded-xl border border-line flex items-center gap-2 font-semibold"><Phone className="w-4 h-4" /> Call</a>}
                  {a.status === 'active' && <button disabled={set.isPending} onClick={() => set.mutate({ id: a._id, status: 'acknowledged' })} className="h-11 px-5 rounded-xl bg-danger text-white font-semibold">Send help</button>}
                  {a.status === 'acknowledged' && <button disabled={set.isPending} onClick={() => set.mutate({ id: a._id, status: 'resolved' })} className="h-11 px-5 rounded-xl bg-black text-white font-semibold flex items-center gap-2"><Check className="w-4 h-4" /> Mark safe</button>}
                  {a.status === 'resolved' && <span className="h-11 px-4 flex items-center text-muted-foreground">{a.resolvedAt ? `Safe at ${format(new Date(a.resolvedAt), 'h:mm a')}` : 'Safe'}</span>}
                </div>
              </li>
            );
          })}
        </ul>
        {!isLoading && !alerts.length && <p className="px-6 py-10 text-center text-muted-foreground">No SOS alerts yet. When a passenger presses SOS it shows here and pops up on every screen.</p>}
      </section>
    </div>
  );
}
