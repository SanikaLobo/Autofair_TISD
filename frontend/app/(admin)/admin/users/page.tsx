'use client';

// Passengers who use the app, with how to reach them and their emergency contacts.
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Search } from '@/components/icons';
import { adminApi } from '@/lib/api';

export default function AdminUsersPage() {
  const [search, setSearch] = useState('');
  const { data, isLoading } = useQuery({ queryKey: ['admin-users', search], queryFn: () => adminApi.getUsers({ search: search || undefined, limit: 100 }) });
  const users: any[] = (data?.data?.users || []).filter((u: any) => u.role !== 'admin');

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-6">
        <div>
          <h1 className="text-[32px] leading-tight">Passengers</h1>
          <p className="text-muted-foreground mt-1">{isLoading ? 'Loading…' : `${users.length} people use AutoFair`}</p>
        </div>
        <label className="relative w-[360px]">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or phone"
            className="w-full h-12 rounded-xl bg-white pl-11 pr-4 outline-none focus:ring-2 focus:ring-black" />
        </label>
      </div>
      <section className="rounded-2xl bg-white overflow-hidden">
        <table className="w-full text-[15px]">
          <thead className="text-left text-sm text-muted-foreground border-b border-line">
            <tr><th className="px-5 py-3 font-medium">Name</th><th className="px-5 py-3 font-medium">Phone</th><th className="px-5 py-3 font-medium">Emergency contacts</th><th className="px-5 py-3 font-medium">Language</th><th className="px-5 py-3 font-medium text-right">Joined</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((u) => (
              <tr key={u._id}>
                <td className="px-5 py-3.5">
                  <span className="flex items-center gap-3 font-semibold">
                    <span className="w-9 h-9 rounded-full bg-surface-2 flex items-center justify-center font-bold">{u.name?.charAt(0).toUpperCase()}</span>
                    {u.name}
                  </span>
                </td>
                <td className="px-5 py-3.5 tabular">{u.phone ? `+91 ${u.phone.slice(0, 5)} ${u.phone.slice(5)}` : '–'}</td>
                <td className="px-5 py-3.5 text-muted-foreground">{u.emergencyContacts?.length ? u.emergencyContacts.map((c: any) => c.name).join(', ') : 'None added'}</td>
                <td className="px-5 py-3.5">{({ en: 'English', hi: 'हिंदी', mr: 'मराठी' } as Record<string, string>)[u.language] || 'English'}</td>
                <td className="px-5 py-3.5 text-right text-muted-foreground">{u.createdAt ? format(new Date(u.createdAt), 'd MMM yyyy') : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!isLoading && !users.length && <p className="px-5 py-8 text-center text-muted-foreground">No passengers match that search.</p>}
      </section>
    </div>
  );
}
