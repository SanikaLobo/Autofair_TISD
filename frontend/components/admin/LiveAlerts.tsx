'use client';

// Pop-ups at the top right of the command center for every new SOS and report, the moment they arrive.
// Socket.IO pushes make it instant; a light check every few seconds catches anything a socket missed.
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Battery, X } from '@/components/icons';
import { adminApi } from '@/lib/api';
import { prettyPlate } from '@/lib/plate';
import { playAlertBeep } from '@/lib/alertSound';

type Alert = { id: string; kind: 'sos' | 'report'; doc: any };
const REASON: Record<string, string> = { unsafe: 'Feels unsafe', harassment: 'Harassment', overcharging: 'Overcharging', rash_driving: 'Rash driving', other: 'Needs help' };
const KIND = (c: any) => c.categories?.includes('refusal_to_go') ? 'Refused to go' : c.type === 'fare' ? 'Overcharged' : 'Misconduct';

export function LiveAlerts() {
  const qc = useQueryClient();
  const sos = useQuery({ queryKey: ['admin-sos-open'], queryFn: () => adminApi.getSOS({ limit: 20 }), refetchInterval: 5000 });
  const reports = useQuery({ queryKey: ['admin-reports-latest'], queryFn: () => adminApi.getComplaints({ limit: 8 }), refetchInterval: 6000 });
  const seen = useRef<Set<string> | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);

  useEffect(() => {
    const s: any[] = sos.data?.data?.alerts || [];
    const r: any[] = reports.data?.data?.complaints || [];
    if (!sos.data || !reports.data) return;
    if (!seen.current) { seen.current = new Set([...s, ...r].map((x) => x._id)); return; } // what was there when the page opened
    const fresh: Alert[] = [
      ...s.filter((x) => x.status === 'active' && !seen.current!.has(x._id)).map((doc) => ({ id: doc._id, kind: 'sos' as const, doc })),
      ...r.filter((x) => !seen.current!.has(x._id)).map((doc) => ({ id: doc._id, kind: 'report' as const, doc })),
    ];
    [...s, ...r].forEach((x) => seen.current!.add(x._id));
    if (!fresh.length) return;
    playAlertBeep(fresh.some((a) => a.kind === 'sos'));
    setAlerts((a) => [...fresh, ...a].slice(0, 4));
    qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('admin-') && q.queryKey[0] !== 'admin-sos-open' && q.queryKey[0] !== 'admin-reports-latest' });
  }, [sos.data, reports.data]); // eslint-disable-line react-hooks/exhaustive-deps

  // reports fade away after a while; an SOS stays until someone acts on it
  useEffect(() => {
    if (!alerts.some((a) => a.kind === 'report')) return;
    const id = setTimeout(() => setAlerts((a) => a.filter((x) => x.kind === 'sos')), 12000);
    return () => clearTimeout(id);
  }, [alerts]);

  const close = (id: string) => setAlerts((a) => a.filter((x) => x.id !== id));
  const help = useMutation({
    mutationFn: (id: string) => adminApi.updateSOSStatus(id, { status: 'acknowledged' }),
    onSuccess: (_, id) => { close(id); qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('admin-') }); },
  });

  return (
    <div className="fixed top-5 right-5 z-[300] w-[380px] space-y-3" aria-live="assertive">
      <AnimatePresence initial={false}>
        {alerts.map(({ id, kind, doc }) => (
          <motion.div key={id} layout initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }} transition={{ duration: 0.2 }}
            className={`rounded-2xl p-4 shadow-[0_16px_40px_rgba(0,0,0,0.22)] ${kind === 'sos' ? 'bg-danger text-white' : 'bg-white'}`}>
            <div className="flex items-start gap-3">
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-semibold ${kind === 'sos' ? 'text-white/80' : 'text-muted-foreground'}`}>{kind === 'sos' ? 'New SOS' : 'New report'}</p>
                {kind === 'sos' ? (
                  <>
                    <p className="text-lg font-bold leading-tight mt-0.5">{doc.userId?.name || 'Passenger'}</p>
                    <p className="text-sm text-white/90 mt-1">{REASON[doc.reason] || 'Needs help'} · {doc.location?.address || `${doc.location?.lat?.toFixed(4)}, ${doc.location?.lng?.toFixed(4)}`}</p>
                    {doc.batteryPercent != null && <p className="text-sm font-semibold mt-1 flex items-center gap-1"><Battery className="w-4 h-4" /> Battery {doc.batteryPercent}%</p>}
                  </>
                ) : (
                  <>
                    <p className="text-lg font-bold leading-tight mt-0.5">{KIND(doc)}{doc.autoPlate ? ` · ${prettyPlate(doc.autoPlate)}` : ''}</p>
                    <p className="text-sm text-muted-foreground mt-1 truncate">{doc.location?.address || doc.route?.pickup || doc.description}</p>
                  </>
                )}
              </div>
              <button onClick={() => close(id)} aria-label="Dismiss" className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${kind === 'sos' ? 'hover:bg-white/15' : 'hover:bg-surface-2'}`}>
                <X className="w-4 h-4" />
              </button>
            </div>
            {kind === 'sos' ? (
              <div className="grid grid-cols-[1fr_auto] gap-2 mt-3">
                <button onClick={() => help.mutate(id)} disabled={help.isPending} className="h-11 rounded-xl bg-white text-danger font-bold">Send help</button>
                {doc.userId?.phone && <a href={`tel:+91${doc.userId.phone}`} className="h-11 px-4 rounded-xl border border-white/40 flex items-center font-semibold">Call</a>}
              </div>
            ) : (
              <Link href="/admin/complaints" onClick={() => close(id)} className="mt-3 h-10 rounded-xl border border-line flex items-center justify-center text-sm font-semibold">Open reports</Link>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
