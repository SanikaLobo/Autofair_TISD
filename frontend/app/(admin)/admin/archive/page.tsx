'use client';

// Closed cases: every report the RTO resolved, with what was done.
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Search } from '@/components/icons';
import { adminApi } from '@/lib/api';
import { prettyPlate } from '@/lib/plate';

const KIND = (c: any) => c.categories?.includes('refusal_to_go') ? 'Refused to go' : c.type === 'fare' ? 'Overcharged' : 'Misconduct';

export default function AdminArchivePage() {
  const [search, setSearch] = useState('');
  const { data, isLoading } = useQuery({
    queryKey: ['admin-archive', search],
    queryFn: () => adminApi.getComplaints({ status: 'resolved,cleared', search: search || undefined, limit: 100 }),
  });
  const cases: any[] = data?.data?.complaints || [];

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-6">
        <div>
          <h1 className="text-[32px] leading-tight">Closed cases</h1>
          <p className="text-muted-foreground mt-1">{isLoading ? 'Loading…' : `${cases.length} reports resolved`}</p>
        </div>
        <label className="relative w-[360px]">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by auto number or passenger"
            className="w-full h-12 rounded-xl bg-white pl-11 pr-4 outline-none focus:ring-2 focus:ring-black" />
        </label>
      </div>

      <section className="rounded-2xl bg-white overflow-hidden">
        <table className="w-full text-[15px]">
          <thead className="text-left text-sm text-muted-foreground border-b border-line">
            <tr>
              <th className="px-5 py-3 font-medium">Reported</th><th className="px-5 py-3 font-medium">What</th>
              <th className="px-5 py-3 font-medium">Auto</th><th className="px-5 py-3 font-medium">Passenger</th>
              <th className="px-5 py-3 font-medium">Where</th><th className="px-5 py-3 font-medium">What was done</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {cases.map((c) => (
              <tr key={c._id} className="align-top">
                <td className="px-5 py-3.5 whitespace-nowrap text-muted-foreground">{format(new Date(c.createdAt), 'd MMM yyyy')}</td>
                <td className="px-5 py-3.5 font-semibold whitespace-nowrap">{KIND(c)}{c.actualFare ? <span className="block text-sm font-normal text-muted-foreground tabular">₹{c.actualFare} for ₹{c.expectedFare}</span> : null}</td>
                <td className="px-5 py-3.5 font-semibold tracking-wide whitespace-nowrap">{c.autoPlate ? prettyPlate(c.autoPlate) : '–'}</td>
                <td className="px-5 py-3.5 whitespace-nowrap">{c.userId?.name || 'Passenger'}</td>
                <td className="px-5 py-3.5 text-muted-foreground">{c.location?.address || c.route?.pickup || '–'}</td>
                <td className="px-5 py-3.5 max-w-[360px]">{c.adminNotes || <span className="text-muted-foreground">Closed</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!isLoading && !cases.length && <p className="px-5 py-8 text-center text-muted-foreground">No closed cases yet. Cases you resolve on the Reports page appear here.</p>}
      </section>
    </div>
  );
}
