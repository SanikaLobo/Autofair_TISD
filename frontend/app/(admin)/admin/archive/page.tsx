'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Archive, Search, FileText } from 'lucide-react';
import { adminApi } from '@/lib/api';
import { LoadingGrid, StatusBadge, EmptyState } from '@/components/shared/States';
import { format } from 'date-fns';

export default function AdminArchivePage() {
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-archive', search],
    queryFn: () => adminApi.getComplaints({ status: 'cleared', search: search || undefined, limit: 50 }),
  });

  const complaints = data?.data?.complaints || [];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="font-display text-4xl font-black uppercase mb-1 tracking-tight">Case Archive</h1>
        <p className="font-bold uppercase tracking-wider text-xs bg-black text-white inline-block px-3 py-1 shadow-neo-sm">
          Historical System Records
        </p>
      </div>

      <div className="neo-card p-4 bg-white flex flex-wrap gap-4 items-center border-[3px] border-black shadow-neo">
        <div className="relative flex-1 min-w-[280px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-black z-10" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search archived cases by auto number, user, or ID..."
            className="input-neo pl-11 py-2 text-sm focus:shadow-neo"
          />
        </div>
      </div>

      {isLoading && <LoadingGrid />}

      {!isLoading && complaints.length === 0 && (
        <EmptyState
          title="No archived cases found"
          subtitle="The vault is empty. No matching historical records found."
          icon={<Archive className="w-10 h-10" />}
        />
      )}

      {!isLoading && complaints.length > 0 && (
        <div className="neo-card bg-white border-[3px] border-black shadow-neo overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-black text-white text-[10px] uppercase font-black tracking-widest border-b-[3px] border-black">
                <tr>
                  <th className="px-6 py-4">Submission Date</th>
                  <th className="px-6 py-4">Dispute Category</th>
                  <th className="px-6 py-4">Subject Name</th>
                  <th className="px-6 py-4">Vehicle ID</th>
                  <th className="px-6 py-4">Lifecycle State</th>
                  <th className="px-6 py-4 text-right">Admin Resolution</th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-black/10">
                {complaints.map((c: any) => (
                  <tr key={c._id} className="hover:bg-primary/5 transition-colors group">
                    <td className="px-6 py-4 text-xs font-bold text-muted-foreground whitespace-nowrap">
                      {format(new Date(c.createdAt), 'dd MMM yyyy')}
                    </td>
                    <td className="px-6 py-4 capitalize font-black text-sm tracking-tight">{c.type}</td>
                    <td className="px-6 py-4 text-sm font-bold">{c.userId?.name || 'Unknown'}</td>
                    <td className="px-6 py-4 font-mono font-black text-xs text-primary bg-primary/5 border border-primary/20 rounded px-2 py-1 inline-block mt-3 ml-6">{c.autoPlate || 'N/A'}</td>
                    <td className="px-6 py-4">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="px-6 py-4 text-right text-xs font-medium italic text-muted-foreground max-w-[200px] truncate">
                      {c.adminNotes || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
