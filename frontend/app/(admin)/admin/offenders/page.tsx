'use client';

// Autos with 3 or more complaints in 90 days, for the RTO to act on. Exports to a spreadsheet.
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Download } from '@/components/icons';
import { adminApi } from '@/lib/api';
import { LoadingGrid, EmptyState } from '@/components/shared/States';
import { prettyPlate } from '@/lib/plate';

export default function OffendersPage() {
  const { data = [], isLoading } = useQuery({ queryKey: ['admin-offenders'], queryFn: adminApi.getOffenders, refetchInterval: 30_000 });

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-semibold mb-1">Repeat offenders</h1>
          <p className="section-label">Autos with 3+ complaints in the last 90 days</p>
        </div>
        <button onClick={() => adminApi.downloadOffendersCsv()} disabled={!data.length} className="btn-dark">
          <Download className="w-5 h-5" /> Export CSV
        </button>
      </div>

      {isLoading ? <LoadingGrid /> : data.length === 0 ? (
        <EmptyState title="No repeat offenders" subtitle="Autos show up here after their third complaint." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr className="border-b border-line">
                <th className="p-4">Plate</th><th className="p-4 text-right">Complaints</th><th className="p-4 text-right">Refusals</th>
                <th className="p-4 text-right">Overcharging</th><th className="p-4 text-right">Rating</th><th className="p-4">Last complaint</th>
              </tr>
            </thead>
            <tbody>
              {data.map((o) => (
                <tr key={o.plate} className="border-b border-line last:border-0">
                  <td className="p-4 font-mono font-semibold whitespace-nowrap">{prettyPlate(o.plate)}</td>
                  <td className="p-4 text-right font-semibold text-danger">{o.complaints}</td>
                  <td className="p-4 text-right">{o.refusals}</td>
                  <td className="p-4 text-right">{o.overcharging}</td>
                  <td className="p-4 text-right whitespace-nowrap">{o.rating != null ? `${o.rating} ★ (${o.reviews})` : '–'}</td>
                  <td className="p-4 whitespace-nowrap">{format(new Date(o.last), 'dd MMM yyyy')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
