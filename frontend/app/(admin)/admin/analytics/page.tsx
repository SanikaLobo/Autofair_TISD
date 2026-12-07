'use client';

// Analytics for the RTO: what passengers report, where, when, how much extra they were charged and
// how fast SOS alerts were closed. Plain bars, one ink colour, the busiest value in yellow.
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { adminApi } from '@/lib/api';
import { LoadingGrid, ErrorState } from '@/components/shared/States';

const CATEGORY: Record<string, string> = {
  overcharging: 'Overcharging', refusal_to_go: 'Refused to go', rude_behavior: 'Rude behaviour', unsafe_driving: 'Unsafe driving',
  harassment: 'Harassment', meter_tampering: 'Meter tampering', route_manipulation: 'Long route', other: 'Other',
};
const VERDICT: Array<[string, string, string]> = [
  ['fair', 'Fair', 'bg-success'], ['slightly_high', 'Slightly high', 'bg-primary'],
  ['suspicious', 'Suspicious', 'bg-warning'], ['likely_overcharged', 'Overcharged', 'bg-danger'],
];

function Kpi({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) {
  return (
    <div className="rounded-2xl bg-white px-5 py-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="wide tabular text-3xl font-bold mt-1">{value}</p>
      {note && <p className="text-sm text-muted-foreground mt-0.5">{note}</p>}
    </div>
  );
}

function Card({ title, note, children, className = '' }: { title: string; note?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl bg-white p-5 ${className}`}>
      <div className="flex items-baseline justify-between mb-4">
        <h2 className="text-lg">{title}</h2>
        {note && <p className="text-sm text-muted-foreground">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function Bars({ rows }: { rows: Array<{ label: string; n: number }> }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  if (!rows.length) return <p className="text-muted-foreground">No reports yet.</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r, i) => (
        <li key={r.label} className="grid grid-cols-[150px_1fr_36px] items-center gap-3 text-[15px]">
          <span className="truncate">{r.label}</span>
          <span className="h-2.5 rounded-full bg-surface-2 overflow-hidden">
            <span className={`block h-full rounded-full ${i === 0 ? 'bg-primary' : 'bg-black'}`} style={{ width: `${(r.n / max) * 100}%` }} />
          </span>
          <span className="tabular text-right font-semibold">{r.n}</span>
        </li>
      ))}
    </ul>
  );
}

function Columns({ values, labels, height = 140 }: { values: number[]; labels: [string, string, string]; height?: number }) {
  const max = Math.max(1, ...values);
  const peak = values.indexOf(Math.max(...values));
  return (
    <div>
      <div className="flex items-end gap-[3px]" style={{ height }}>
        {values.map((n, i) => (
          <div key={i} title={String(n)} className={`flex-1 rounded-t ${i === peak && n ? 'bg-primary' : 'bg-black'}`}
            style={{ height: `${Math.max(2, (n / max) * 100)}%`, opacity: n ? 1 : 0.12 }} />
        ))}
      </div>
      <div className="flex justify-between text-xs text-muted-foreground mt-2">{labels.map((l) => <span key={l}>{l}</span>)}</div>
    </div>
  );
}

export default function AdminAnalyticsPage() {
  const [today] = React.useState(() => Date.now());
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['admin-analytics-full'], queryFn: () => adminApi.getAnalytics(), refetchInterval: 60000 });
  if (isLoading) return <LoadingGrid />;
  if (isError) return <ErrorState onRetry={refetch} />;

  const a = data?.data || {};
  const o = a.overview || {};
  // last 30 days, one column per day (missing days are zero)
  const byDay = new Map<string, number>((a.dailyTrend || []).map((d: any) => [d._id, d.count]));
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(today - (29 - i) * 86400000);
    return { key: d.toISOString().slice(0, 10), d };
  });
  const daily = days.map((d) => byDay.get(d.key) || 0);
  const fmt = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const verdicts = new Map<string, number>((a.verdictBreakdown || []).map((v: any) => [v._id, v.count]));
  const vTotal = VERDICT.reduce((s, [k]) => s + (verdicts.get(k) || 0), 0);
  const resolvedPct = o.totalComplaints ? Math.round((o.resolvedComplaints / o.totalComplaints) * 100) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[32px] leading-tight">Analytics</h1>
        <p className="text-muted-foreground mt-1">All reports from passengers, updated every minute</p>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Kpi label="Reports" value={o.totalComplaints ?? 0} note={`${o.pendingComplaints ?? 0} waiting for action`} />
        <Kpi label="Extra charged, on average" value={o.avgOvercharge != null ? `₹${o.avgOvercharge}` : '–'} note={o.avgOverchargePct != null ? `${o.avgOverchargePct}% above the fair fare` : undefined} />
        <Kpi label="SOS alerts" value={o.totalSOS ?? 0} note={o.sosMinutes != null ? `marked safe in ${o.sosMinutes} min on average` : undefined} />
        <Kpi label="Resolved" value={`${resolvedPct}%`} note={`${o.resolvedComplaints ?? 0} cases closed`} />
      </div>

      <Card title="Reports per day" note="Last 30 days">
        <Columns values={daily} labels={[fmt(days[0].d), fmt(days[15].d), fmt(days[29].d)]} />
      </Card>

      <div className="grid grid-cols-2 gap-6">
        <Card title="What passengers report">
          <Bars rows={(a.categoryBreakdown || []).map((c: any) => ({ label: CATEGORY[c._id] || c._id, n: c.count }))} />
        </Card>
        <Card title="Where" note="Most reported places">
          <Bars rows={(a.topAreas || []).map((c: any) => ({ label: c._id, n: c.count }))} />
        </Card>
        <Card title="When" note="Reports by hour of day">
          <Columns values={a.hours || Array(24).fill(0)} labels={['12 AM', '12 PM', '11 PM']} height={120} />
        </Card>
        <Card title="Meter checks" note={`${vTotal} fares checked`}>
          {vTotal ? (
            <>
              <div className="flex h-4 rounded-full overflow-hidden">
                {VERDICT.map(([k, , cls]) => (verdicts.get(k) ? <span key={k} className={cls} style={{ width: `${(verdicts.get(k)! / vTotal) * 100}%` }} /> : null))}
              </div>
              <ul className="grid grid-cols-2 gap-x-6 gap-y-2 mt-4 text-[15px]">
                {VERDICT.map(([k, label, cls]) => (
                  <li key={k} className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${cls}`} /> {label}
                    <span className="ml-auto tabular font-semibold">{verdicts.get(k) || 0}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="text-muted-foreground">No fare checks yet.</p>}
        </Card>
      </div>
    </div>
  );
}
