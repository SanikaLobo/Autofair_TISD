'use client';

// Hotspots: where passengers reported overcharging, refusals and SOS in the last 90 days.
import React from 'react';
import dynamic from 'next/dynamic';
import { useQuery } from '@tanstack/react-query';
import { insightsApi } from '@/lib/api';

const AutoMap = dynamic(() => import('@/components/map/AutoMap'), { ssr: false });

export default function HotspotsPage() {
  const { data } = useQuery({ queryKey: ['admin-heat'], queryFn: insightsApi.heatmap, refetchInterval: 60000 });
  const cells = data?.cells || [];
  const hours = data?.hours || [];
  const peak = Math.max(1, ...hours);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[32px] leading-tight">Hotspots</h1>
        <p className="text-muted-foreground mt-1">Reports in the last 90 days, by area</p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
        <div className="rounded-2xl bg-white overflow-hidden relative h-[560px]">
          <AutoMap heat={cells} bottomInset={0} />
        </div>
        <div className="space-y-4">
          <section className="rounded-2xl bg-white p-5">
            <h2 className="text-lg">Busiest areas</h2>
            <ul className="mt-2 divide-y divide-line">
              {cells.slice(0, 6).map((c) => (
                <li key={`${c.lat},${c.lng}`} className="py-2.5 flex justify-between text-[15px]">
                  <span className="text-muted-foreground tabular">{c.lat.toFixed(3)}, {c.lng.toFixed(3)}</span>
                  <span className="font-semibold">{c.total} reports</span>
                </li>
              ))}
              {cells.length === 0 && <li className="py-2.5 text-muted-foreground">No reports yet.</li>}
            </ul>
          </section>
          <section className="rounded-2xl bg-white p-5">
            <h2 className="text-lg">By hour of day</h2>
            <div className="flex items-end gap-[3px] h-24 mt-3">
              {hours.map((n, h) => <div key={h} className="flex-1 rounded-t bg-black" style={{ height: `${Math.max(3, (n / peak) * 100)}%`, opacity: n ? 1 : 0.15 }} title={`${h}:00 · ${n}`} />)}
            </div>
            <div className="flex justify-between text-xs text-muted-foreground mt-1"><span>12 AM</span><span>12 PM</span><span>11 PM</span></div>
          </section>
        </div>
      </div>
    </div>
  );
}
