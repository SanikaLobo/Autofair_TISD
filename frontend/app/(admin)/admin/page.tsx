'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { FileText, AlertTriangle, CheckCircle, Clock, TrendingUp, ShieldAlert, BarChart3 } from 'lucide-react';
import { adminApi } from '@/lib/api';
import { LoadingGrid, StatusBadge, PriorityBadge } from '@/components/shared/States';
import { format } from 'date-fns';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar
} from 'recharts';

export default function AdminDashboardPage() {
  const { data: analytics, isLoading } = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: () => adminApi.getAnalytics(),
    refetchInterval: 30000,
  });

  const { data: complaintsData, isLoading: complaintsLoading } = useQuery({
    queryKey: ['admin-complaints-live'],
    queryFn: () => adminApi.getComplaints({ status: 'pending', limit: 5 }),
    refetchInterval: 10000,
  });

  const { data: sosData } = useQuery({
    queryKey: ['admin-sos-live'],
    queryFn: () => adminApi.getSOS({ status: 'active', limit: 5 }),
    refetchInterval: 10000,
  });

  const stats = analytics?.data?.overview;
  const dailyTrend = analytics?.data?.dailyTrend || [];
  const typeBreakdown = analytics?.data?.typeBreakdown || [];

  const statCards = [
    { label: 'Total Complaints', value: stats?.totalComplaints || 0, icon: FileText, color: 'bg-primary' },
    { label: 'Active SOS', value: stats?.totalSOS || 0, icon: ShieldAlert, color: 'bg-danger text-white' },
    { label: 'Pending Cases', value: stats?.pendingComplaints || 0, icon: Clock, color: 'bg-warning' },
    { label: 'Resolved Cases', value: stats?.resolvedComplaints || 0, icon: CheckCircle, color: 'bg-success' },
  ];

  const chartData = dailyTrend.map((d: any) => ({
    date: format(new Date(d._id), 'dd/MM'),
    complaints: d.count,
  }));

  const barData = typeBreakdown.map((t: any) => ({
    name: t._id.replace('_', ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
    count: t.count,
  }));

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="font-display text-4xl font-black uppercase mb-1 tracking-tight text-black">System Overview</h1>
        <p className="font-bold uppercase tracking-wider text-sm bg-black text-white inline-block px-3 py-1 shadow-neo-sm">
          Live Operational Metrics
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={`neo-card p-6 ${stat.color} border-[3px] border-black shadow-[6px_6px_0px_0px_#000] relative overflow-hidden`}
          >
            <stat.icon className="absolute -bottom-4 -right-4 w-24 h-24 opacity-20 text-black pointer-events-none" />
            <p className="font-display font-black text-5xl tracking-tighter mb-2">{stat.value}</p>
            <p className="font-bold uppercase text-xs tracking-wider border-t-2 border-black/20 pt-2">{stat.label}</p>
          </motion.div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Daily Trend */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="neo-card p-6 bg-white border-[3px] border-black shadow-[6px_6px_0px_0px_#000]"
        >
          <div className="flex items-center gap-2 mb-6 border-b-2 border-black pb-2">
            <TrendingUp className="w-6 h-6 text-primary" />
            <p className="font-display font-black uppercase text-xl">Daily Trend (30d)</p>
          </div>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData} margin={{ top: 5, right: 5, bottom: 5, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#000" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: '#000', fontSize: 10, fontWeight: 'bold' }} stroke="#000" strokeWidth={2} />
                <YAxis tick={{ fill: '#000', fontSize: 10, fontWeight: 'bold' }} stroke="#000" strokeWidth={2} />
                <Tooltip
                  contentStyle={{ background: '#fff', border: '3px solid #000', borderRadius: 0, boxShadow: '4px 4px 0px 0px #000', fontWeight: 'bold' }}
                />
                <Line type="step" dataKey="complaints" stroke="#000" strokeWidth={4} dot={{ r: 4, fill: '#FFD700', stroke: '#000', strokeWidth: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center font-bold uppercase text-muted-foreground border-2 border-dashed border-black/20">
              No data available yet
            </div>
          )}
        </motion.div>

        {/* Type Breakdown */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="neo-card p-6 bg-white border-[3px] border-black shadow-[6px_6px_0px_0px_#000]"
        >
          <div className="flex items-center gap-2 mb-6 border-b-2 border-black pb-2">
            <BarChart3 className="w-6 h-6 text-primary" />
            <p className="font-display font-black uppercase text-xl">Category Breakdown</p>
          </div>
          {barData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={barData} margin={{ top: 5, right: 5, bottom: 5, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#000" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#000', fontSize: 10, fontWeight: 'bold' }} stroke="#000" strokeWidth={2} />
                <YAxis tick={{ fill: '#000', fontSize: 10, fontWeight: 'bold' }} stroke="#000" strokeWidth={2} />
                <Tooltip
                  contentStyle={{ background: '#fff', border: '3px solid #000', borderRadius: 0, boxShadow: '4px 4px 0px 0px #000', fontWeight: 'bold' }}
                />
                <Bar dataKey="count" fill="#FFD700" stroke="#000" strokeWidth={3} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center font-bold uppercase text-muted-foreground border-2 border-dashed border-black/20">
              No data available yet
            </div>
          )}
        </motion.div>
      </div>

      {/* Live Feeds */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Pending Complaints */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="neo-card p-6 bg-white border-[3px] border-black shadow-[6px_6px_0px_0px_#000]"
        >
          <div className="flex items-center justify-between mb-6 border-b-2 border-black pb-2">
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 border-2 border-black bg-warning animate-pulse" />
              <p className="font-display font-black uppercase text-xl">Pending Cases</p>
            </div>
            <a href="/admin/complaints" className="font-bold text-xs uppercase hover:bg-black hover:text-white px-2 py-1 transition-colors border-2 border-transparent hover:border-black">
              View All →
            </a>
          </div>
          {complaintsLoading ? (
            <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="h-16 bg-surface animate-pulse border-2 border-black" />)}</div>
          ) : (complaintsData?.data?.complaints || []).length === 0 ? (
            <p className="text-sm font-bold uppercase text-center py-8 bg-surface border-2 border-black">No pending cases</p>
          ) : (
            <div className="space-y-3">
              {(complaintsData?.data?.complaints || []).map((c: any) => (
                <div key={c._id} className="flex items-center gap-4 p-3 bg-surface border-[3px] border-black hover:bg-warning/20 transition-colors">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-black uppercase tracking-wider">{c.type}</span>
                      <PriorityBadge priority={c.priority} />
                    </div>
                    <p className="text-xs font-bold text-muted-foreground truncate">
                      {c.userId?.name} · {format(new Date(c.createdAt), 'hh:mm a')}
                    </p>
                  </div>
                  <StatusBadge status={c.status} />
                </div>
              ))}
            </div>
          )}
        </motion.div>

        {/* Active SOS */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="neo-card p-6 bg-danger/10 border-[3px] border-danger shadow-[6px_6px_0px_0px_#EF4444]"
        >
          <div className="flex items-center justify-between mb-6 border-b-2 border-danger pb-2">
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 border-2 border-black bg-danger animate-ping" />
              <p className="font-display font-black uppercase text-xl text-danger">Active SOS Alerts</p>
            </div>
            <a href="/admin/sos" className="font-bold text-xs uppercase text-danger hover:bg-danger hover:text-white px-2 py-1 transition-colors border-2 border-transparent hover:border-danger">
              View All →
            </a>
          </div>
          {(sosData?.data?.alerts || []).length === 0 ? (
            <p className="text-sm font-bold uppercase text-center py-8 bg-white border-2 border-danger text-danger">No active SOS alerts</p>
          ) : (
            <div className="space-y-3">
              {(sosData?.data?.alerts || []).map((s: any) => (
                <div key={s._id} className="flex items-center gap-4 p-3 bg-white border-[3px] border-danger shadow-[4px_4px_0px_0px_#EF4444]">
                  <div className="p-2 bg-danger text-white border-2 border-black">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-black uppercase truncate">{s.userId?.name || 'Unknown'}</span>
                      <PriorityBadge priority={s.priority} />
                    </div>
                    <p className="text-xs font-bold text-danger">
                      {s.batteryPercent !== undefined && `BATTERY: ${s.batteryPercent}% · `}
                      {format(new Date(s.createdAt), 'hh:mm a')}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
