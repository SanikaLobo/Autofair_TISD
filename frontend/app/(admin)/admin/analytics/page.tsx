'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { BarChart3, TrendingUp, AlertTriangle, FileText, Activity } from 'lucide-react';
import { adminApi } from '@/lib/api';
import { LoadingGrid, ErrorState } from '@/components/shared/States';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Legend, PieChart, Pie, Cell
} from 'recharts';

const COLORS = ['#F59E0B', '#EF4444', '#10B981', '#3B82F6', '#8B5CF6'];

export default function AdminAnalyticsPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-analytics-full'],
    queryFn: () => adminApi.getAnalytics(),
  });

  if (isLoading) return <LoadingGrid />;
  if (isError) return <ErrorState onRetry={refetch} />;

  const analytics = data?.data;
  const overview = analytics?.overview;
  const dailyTrend = analytics?.dailyTrend || [];
  const typeBreakdown = analytics?.typeBreakdown || [];

  const barData = typeBreakdown.map((t: any) => ({
    name: t._id.replace('_', ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
    count: t.count,
  }));

  const lineData = dailyTrend.map((d: any) => ({
    date: new Date(d._id).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
    complaints: d.count,
  }));

  const pieData = [
    { name: 'Pending', value: overview?.pendingComplaints || 0 },
    { name: 'Resolved', value: overview?.resolvedComplaints || 0 },
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="font-display text-4xl font-black uppercase mb-1 tracking-tight">Data Intelligence</h1>
        <p className="font-bold uppercase tracking-wider text-xs bg-black text-white inline-block px-3 py-1 shadow-neo-sm">
          Platform performance & behavior analytics
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: 'Total Complaints', value: overview?.totalComplaints || 0, icon: FileText, color: 'bg-primary' },
          { label: 'SOS Alerts', value: overview?.totalSOS || 0, icon: AlertTriangle, color: 'bg-danger text-white' },
          { label: 'Users Registered', value: overview?.totalUsers || 0, icon: Activity, color: 'bg-info text-white' },
          { label: 'Fare Estimates', value: overview?.totalEstimates || 0, icon: TrendingUp, color: 'bg-success' },
        ].map((kpi, i) => (
          <motion.div
            key={kpi.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={`neo-card p-6 ${kpi.color} border-[3px] border-black shadow-neo relative overflow-hidden`}
          >
            <kpi.icon className="absolute -bottom-2 -right-2 w-16 h-16 opacity-20 text-black" />
            <p className="text-[10px] font-black uppercase tracking-widest mb-1">{kpi.label}</p>
            <p className="font-display text-4xl font-black">{kpi.value}</p>
          </motion.div>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid lg:grid-cols-2 gap-8">
        {/* Trend Chart */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="neo-card p-6 bg-white border-[3px] border-black shadow-neo flex flex-col h-[400px]"
        >
          <div className="flex items-center gap-3 mb-6 border-b-4 border-black pb-3">
             <TrendingUp className="w-6 h-6 text-primary" />
             <p className="font-display font-black uppercase text-xl">Incident Volume (30D)</p>
          </div>
          <div className="flex-1 w-full min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lineData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#000" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: '#000', fontSize: 10, fontWeight: 900 }} axisLine={{ strokeWidth: 3 }} />
                <YAxis tick={{ fill: '#000', fontSize: 10, fontWeight: 900 }} axisLine={{ strokeWidth: 3 }} />
                <Tooltip
                  contentStyle={{ background: '#fff', border: '3px solid #000', borderRadius: 0, boxShadow: '6px 6px 0px 0px #000', fontWeight: 900 }}
                />
                <Line type="stepAfter" dataKey="complaints" stroke="#000" strokeWidth={5} dot={{ fill: '#FFD700', stroke: '#000', strokeWidth: 2, r: 5 }} activeDot={{ r: 8, fill: '#000' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Categories Bar Chart */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="neo-card p-6 bg-white border-[3px] border-black shadow-neo flex flex-col h-[400px]"
        >
          <div className="flex items-center gap-3 mb-6 border-b-4 border-black pb-3">
             <BarChart3 className="w-6 h-6 text-primary" />
             <p className="font-display font-black uppercase text-xl">Category Distribution</p>
          </div>
          <div className="flex-1 w-full min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} layout="vertical" margin={{ top: 0, right: 20, left: 20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#000" horizontal={true} vertical={false} />
                <XAxis type="number" tick={{ fill: '#000', fontSize: 10, fontWeight: 900 }} axisLine={{ strokeWidth: 3 }} />
                <YAxis dataKey="name" type="category" tick={{ fill: '#000', fontSize: 10, fontWeight: 900 }} axisLine={{ strokeWidth: 3 }} width={110} />
                <Tooltip
                  contentStyle={{ background: '#fff', border: '3px solid #000', borderRadius: 0, boxShadow: '6px 6px 0px 0px #000', fontWeight: 900 }}
                />
                <Bar dataKey="count" fill="#3B82F6" stroke="#000" strokeWidth={3}>
                  {barData.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Resolution Status */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="neo-card p-6 bg-white border-[3px] border-black shadow-neo h-[400px] flex flex-col"
        >
          <div className="flex items-center gap-3 mb-6 border-b-4 border-black pb-3">
             <Activity className="w-6 h-6 text-primary" />
             <p className="font-display font-black uppercase text-xl">Efficiency Ratio</p>
          </div>
          <div className="flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={70}
                  outerRadius={100}
                  paddingAngle={8}
                  dataKey="value"
                  stroke="#000"
                  strokeWidth={3}
                >
                  <Cell fill="#F59E0B" /> {/* Pending */}
                  <Cell fill="#10B981" /> {/* Resolved */}
                </Pie>
                <Tooltip contentStyle={{ background: '#fff', border: '3px solid #000', borderRadius: 0, boxShadow: '6px 6px 0px 0px #000', fontWeight: 900 }} />
                <Legend verticalAlign="bottom" height={36} iconType="rect" formatter={(value) => <span className="font-black uppercase text-xs text-black">{value}</span>} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Quick Insights */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="neo-card p-6 bg-black text-white border-[3px] border-black shadow-neo h-[400px]"
        >
          <div className="flex items-center gap-3 mb-6 border-b-4 border-primary pb-3">
            <BarChart3 className="w-6 h-6 text-primary" />
            <p className="font-display font-black uppercase text-xl text-primary underline decoration-primary decoration-4 underline-offset-8">Intelligence Brief</p>
          </div>
          <ul className="space-y-6">
            <li className="flex items-start gap-4">
              <div className="w-8 h-8 bg-primary text-black border-2 border-white flex-shrink-0 flex items-center justify-center font-black shadow-[2px_2px_0px_0px_#fff]">1</div>
              <p className="text-sm font-bold uppercase tracking-tight leading-relaxed">
                <span className="text-primary">{barData[0]?.name || 'Overcharging'}</span> is the dominant dispute vector on the platform currently.
              </p>
            </li>
            <li className="flex items-start gap-4">
               <div className="w-8 h-8 bg-success text-black border-2 border-white flex-shrink-0 flex items-center justify-center font-black shadow-[2px_2px_0px_0px_#fff]">2</div>
              <p className="text-sm font-bold uppercase tracking-tight leading-relaxed">
                System efficiency is at <span className="text-success">{Math.round((overview?.resolvedComplaints / (overview?.totalComplaints || 1)) * 100)}%</span> resolution rate.
              </p>
            </li>
            <li className="flex items-start gap-4">
               <div className="w-8 h-8 bg-danger text-white border-2 border-white flex-shrink-0 flex items-center justify-center font-black shadow-[2px_2px_0px_0px_#fff]">3</div>
              <p className="text-sm font-bold uppercase tracking-tight leading-relaxed">
                <span className="text-danger">{overview?.totalSOS || 0} Critical SOS</span> events have been mitigated since deployment.
              </p>
            </li>
          </ul>
        </motion.div>
      </div>
    </div>
  );
}
