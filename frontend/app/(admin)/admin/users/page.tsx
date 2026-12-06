'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Users, Search, UserCheck } from 'lucide-react';
import { adminApi } from '@/lib/api';
import { LoadingGrid, EmptyState, StatusBadge } from '@/components/shared/States';
import { format } from 'date-fns';

export default function AdminUsersPage() {
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-users', search],
    queryFn: () => adminApi.getUsers({ search: search || undefined, limit: 50 }),
  });

  const users = data?.data?.users || [];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="font-display text-4xl font-semibold mb-1">User Management</h1>
        <p className="section-label">
          Platform Directory & Access Control
        </p>
      </div>

      <div className="card p-4 flex flex-wrap gap-4 items-center">
        <div className="relative flex-1 min-w-[280px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-foreground z-10" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search users by name, email, or phone..."
            className="field pl-11 py-2 text-sm focus:shadow-soft"
          />
        </div>
      </div>

      {isLoading && <LoadingGrid />}

      {!isLoading && users.length === 0 && (
        <EmptyState
          title="No users found"
          subtitle="The search yielded zero matches. Verify the credentials."
          icon={<Users className="w-10 h-10" />}
        />
      )}

      {!isLoading && users.length > 0 && (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {users.map((user: any) => (
            <div key={user._id} className="card p-5 hover:translate-x-1 transition-transform">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 border border-line rounded-xl bg-primary flex items-center justify-center text-foreground font-semibold text-xl shadow-soft">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display font-semibold text-sm truncate leading-tight">{user.name}</h3>
                    <div className="mt-1">
                       <StatusBadge status={user.role === 'admin' ? 'active' : 'cleared'} />
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2 border-t border-line/10 pt-4">
                <div className="flex flex-col">
                  <span className="text-[10px] font-semibold uppercase text-muted-foreground">Contact Email</span>
                  <span className="text-xs font-semibold truncate">{user.email}</span>
                </div>
                {user.phone && (
                  <div className="flex flex-col">
                    <span className="text-[10px] font-semibold uppercase text-muted-foreground">Phone Line</span>
                    <span className="text-xs font-semibold">{user.phone}</span>
                  </div>
                )}
                <div className="flex flex-col">
                  <span className="text-[10px] font-semibold uppercase text-muted-foreground">Joined Platform</span>
                  <span className="text-xs font-semibold">{format(new Date(user.createdAt), 'dd MMM yyyy')}</span>
                </div>
              </div>

              {user.role === 'admin' && (
                <div className="mt-4 flex items-center gap-2 text-[10px] font-semibold uppercase bg-ink text-white p-2 rounded-2xl">
                  <UserCheck className="w-3 h-3 text-primary" /> Verified System Admin
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
