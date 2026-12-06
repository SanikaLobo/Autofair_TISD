'use client';

import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { MapPin, AlertTriangle, FileText, Info } from 'lucide-react';
import { adminApi } from '@/lib/api';
import { LoadingGrid, EmptyState } from '@/components/shared/States';

export default function AdminMapPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-map-data'],
    queryFn: () => adminApi.getMapData(),
    refetchInterval: 30000,
  });

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return null;
  if (isLoading) return <LoadingGrid />;

  const mapPoints = data?.data?.mapPoints || [];
  const sosPoints = mapPoints.filter((p: any) => p.markerType === 'sos');
  const complaintPoints = mapPoints.filter((p: any) => p.markerType !== 'sos');
  const hasData = mapPoints.length > 0;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 h-[calc(100vh-8rem)] flex flex-col">
      <div>
        <h1 className="font-display text-4xl font-black uppercase mb-1 tracking-tight">Geospatial Intelligence</h1>
        <p className="font-bold uppercase tracking-wider text-xs bg-black text-white inline-block px-3 py-1 shadow-neo-sm">
          Live Mumbai Incident Grid
        </p>
      </div>

      <div className="flex-1 neo-card p-0 overflow-hidden relative border-[3px] border-black shadow-neo bg-[#F3F4F6]">
        {/* Placeholder Map since we can't inject Mapbox/Google Maps keys easily without user setup */}
        <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
          {/* Heavy Tactical Grid */}
          <div className="absolute inset-0 bg-grid-pattern opacity-30" />
          <div className="absolute inset-0" style={{ backgroundImage: 'linear-gradient(#000 1.5px, transparent 1.5px), linear-gradient(90deg, #000 1.5px, transparent 1.5px)', backgroundSize: '80px 80px' }} />
          
          {!hasData ? (
            <div className="relative z-10 p-12 bg-white border-[4px] border-black shadow-[12px_12px_0px_0px_#000] text-center max-w-md">
              <div className="w-20 h-20 bg-primary border-[3px] border-black shadow-neo-sm flex items-center justify-center mx-auto mb-6">
                <MapPin className="w-10 h-10 text-black" />
              </div>
              <h2 className="font-display font-black text-2xl uppercase mb-3">No Target Locations</h2>
              <p className="text-sm font-bold text-muted-foreground uppercase tracking-tight">
                Current network state is clear. Zero active incidents with GPS telemetry reported.
              </p>
            </div>
          ) : (
            <>
              {/* Tactical Legend */}
              <div className="absolute top-6 left-6 z-10 p-5 bg-white border-[3px] border-black shadow-neo space-y-4 w-52">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground border-b-2 border-black pb-2">Tactical Overlay</p>
                <div className="flex items-center gap-3">
                  <div className="w-5 h-5 border-2 border-black bg-danger shadow-[2px_2px_0px_0px_#000] animate-pulse" />
                  <span className="text-xs font-black uppercase tracking-tight">Critical SOS</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-5 h-5 border-2 border-black bg-primary shadow-[2px_2px_0px_0px_#000]" />
                  <span className="text-xs font-black uppercase tracking-tight">Fare Dispute</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-5 h-5 border-2 border-black bg-white shadow-[2px_2px_0px_0px_#000]" />
                  <span className="text-xs font-black uppercase tracking-tight">Other Report</span>
                </div>
              </div>

              {/* Mock Markers */}
              <div className="relative w-full h-full">
                {sosPoints.map((s: any, i: number) => {
                  if (!s.location?.lat) return null;
                  const top = 50 + (19.0760 - s.location.lat) * 1000;
                  const left = 50 + (s.location.lng - 72.8777) * 1000;
                  return (
                    <div key={s._id} className="absolute flex flex-col items-center group cursor-pointer"
                         style={{ top: `${Math.max(10, Math.min(90, top))}%`, left: `${Math.max(10, Math.min(90, left))}%` }}>
                      <div className="w-10 h-10 border-2 border-black bg-danger/20 rounded-full animate-ping absolute" />
                      <div className="w-6 h-6 border-[3px] border-black bg-danger shadow-neo-sm flex items-center justify-center relative z-10">
                         <AlertTriangle className="w-3 h-3 text-white" />
                      </div>
                      
                      {/* Tactical Tooltip */}
                      <div className="absolute bottom-full mb-3 bg-black text-white border-2 border-danger p-3 text-[10px] font-black uppercase tracking-widest w-48 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20 shadow-neo">
                        <p className="text-danger mb-1">CRITICAL SOS ALERT</p>
                        <p className="text-white/70">SUBJECT: {s.userId?.name || 'UNKNOWN'}</p>
                      </div>
                    </div>
                  );
                })}

                {complaintPoints.map((c: any, i: number) => {
                  if (!c.location?.lat) return null;
                  const isFare = c.type === 'fare';
                  const top = 50 + (19.0760 - c.location.lat) * 1000;
                  const left = 50 + (c.location.lng - 72.8777) * 1000;
                  return (
                    <div key={c._id} className="absolute flex flex-col items-center group cursor-pointer"
                         style={{ top: `${Math.max(10, Math.min(90, top))}%`, left: `${Math.max(10, Math.min(90, left))}%` }}>
                      <div className={`w-5 h-5 border-[3px] border-black ${isFare ? 'bg-primary' : 'bg-white'} shadow-neo-sm relative z-10`} />
                      
                      {/* Tactical Tooltip */}
                      <div className="absolute bottom-full mb-3 bg-white text-black border-2 border-black p-3 text-[10px] font-black uppercase tracking-widest w-48 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20 shadow-neo">
                        <p className="mb-1">{c.type} DISPUTE</p>
                        <p className="text-muted-foreground">ID: {c._id.slice(-6)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          <div className="absolute bottom-6 right-6 z-10 flex items-center gap-3 p-4 bg-white border-[3px] border-black shadow-neo max-w-sm">
            <Info className="w-6 h-6 flex-shrink-0 text-primary" />
            <p className="text-[10px] font-black uppercase leading-tight tracking-tighter">
              TACTICAL SIMULATION MODE. IN PRODUCTION, THIS INTEGRATES WITH MAPBOX GL JS GEOMETRY ENGINES.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
