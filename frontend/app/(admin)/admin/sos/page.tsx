'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { AlertTriangle, MapPin, Check, Battery, X, Clock, Navigation } from 'lucide-react';
import { adminApi } from '@/lib/api';
import { LoadingGrid, StatusBadge, PriorityBadge, EmptyState } from '@/components/shared/States';
import { useToast } from '@/components/shared/Toast';
import { format } from 'date-fns';

export default function AdminSOSPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [selectedSOS, setSelectedSOS] = useState<any>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-sos-list'],
    queryFn: () => adminApi.getSOS({ limit: 50 }),
    refetchInterval: 10000,
  });

  const { mutate: updateStatus, isPending } = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      adminApi.updateSOSStatus(id, { status }),
    onSuccess: () => {
      toast.success('SOS Status Updated');
      queryClient.invalidateQueries({ queryKey: ['admin-sos-list'] });
      setSelectedSOS(null);
    },
    onError: (err: any) => toast.error('Failed to update', err.message),
  });

  const sosAlerts = data?.data?.alerts || [];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="font-display text-4xl font-black uppercase mb-1 tracking-tight text-danger">Emergency SOS</h1>
        <p className="font-bold uppercase tracking-wider text-xs bg-danger text-white inline-block px-3 py-1 shadow-neo-sm">
          Live Critical Response Monitor
        </p>
      </div>

      {isLoading && <LoadingGrid />}

      {!isLoading && sosAlerts.length === 0 && (
        <EmptyState
          title="No Active Alerts"
          subtitle="The horizon is clear. No distress signals detected across the network."
          icon={<AlertTriangle className="w-10 h-10 text-success" />}
        />
      )}

      {!isLoading && sosAlerts.length > 0 && (
        <div className="space-y-4">
          {sosAlerts.map((sos: any) => (
            <motion.div
              key={sos._id}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              onClick={() => setSelectedSOS(sos)}
              className={`neo-card p-5 cursor-pointer transition-all ${
                sos.status === 'active' 
                  ? 'bg-danger/5 border-danger shadow-[6px_6px_0px_0px_#EF4444] animate-[pulse_2s_infinite]' 
                  : 'bg-white border-black shadow-neo'
              }`}
            >
              <div className="flex items-start gap-5">
                <div className={`w-16 h-16 border-[3px] border-black shadow-neo-sm flex-shrink-0 flex items-center justify-center ${
                  sos.status === 'active' ? 'bg-danger text-white' : 'bg-surface-2 text-black'
                }`}>
                  <AlertTriangle className={`w-8 h-8 ${sos.status === 'active' ? 'animate-bounce' : ''}`} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                    <div className="flex items-center gap-3">
                      <span className="font-display font-black text-xl uppercase tracking-tight">{sos.userId?.name || 'Unknown Subject'}</span>
                      <PriorityBadge priority={sos.priority} />
                      {sos.status === 'active' && <span className="bg-danger text-white border-2 border-black px-2 py-0.5 text-[10px] font-black uppercase tracking-tighter">IMMEDIATE ACTION</span>}
                    </div>
                    <span className="text-[10px] font-black uppercase text-muted-foreground bg-black/5 px-2 py-1 border border-black/10">
                      REC: {format(new Date(sos.createdAt), 'dd MMM · HH:mm:ss')}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-6 mt-4">
                    {sos.batteryPercent !== undefined && (
                      <div className="flex flex-col">
                        <span className="text-[10px] font-black uppercase text-muted-foreground">Device Energy</span>
                        <div className="flex items-center gap-2 mt-0.5">
                          <Battery className={`w-4 h-4 ${sos.batteryPercent < 20 ? 'text-danger' : 'text-success'}`} />
                          <span className="text-sm font-black">{sos.batteryPercent}%</span>
                        </div>
                      </div>
                    )}
                    {sos.location && (
                      <div className="flex flex-col">
                        <span className="text-[10px] font-black uppercase text-muted-foreground">GPS Grid</span>
                        <div className="flex items-center gap-2 mt-0.5">
                          <MapPin className="w-4 h-4 text-primary" />
                          <span className="text-sm font-mono font-bold tracking-tighter">{sos.location.lat.toFixed(4)}, {sos.location.lng.toFixed(4)}</span>
                        </div>
                      </div>
                    )}
                    {sos.reason && (
                      <div className="flex flex-col">
                        <span className="text-[10px] font-black uppercase text-muted-foreground">Dispatch Reason</span>
                        <span className="text-sm font-black uppercase tracking-tight text-danger mt-0.5">{sos.reason.replace('_', ' ')}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {selectedSOS && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md"
          onClick={() => setSelectedSOS(null)}>
          <motion.div
            initial={{ scale: 0.9, opacity: 0, rotate: 1 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            className="bg-white border-[4px] border-black shadow-[12px_12px_0px_0px_#EF4444] p-8 max-w-xl w-full relative"
            onClick={e => e.stopPropagation()}
          >
            <button 
              className="absolute top-4 right-4 p-2 border-2 border-black hover:bg-danger hover:text-white transition-colors z-10"
              onClick={() => setSelectedSOS(null)}
            >
              <X className="w-6 h-6" />
            </button>

            <div className="mb-8 border-b-4 border-black pb-4">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-8 h-8 text-danger" />
                <h2 className="font-display font-black text-3xl uppercase tracking-tighter text-danger">Distress Profile</h2>
              </div>
            </div>

            <div className="space-y-6">
              <div className="neo-card p-4 bg-surface-2 border-2 border-black shadow-neo-sm">
                <p className="section-label mb-3">Distress Subject</p>
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 border-2 border-black bg-danger text-white flex items-center justify-center font-black text-2xl shadow-neo-sm">
                    {selectedSOS.userId?.name?.charAt(0)}
                  </div>
                  <div>
                    <p className="text-xl font-black uppercase leading-tight">{selectedSOS.userId?.name}</p>
                    <p className="text-sm font-bold text-muted-foreground">{selectedSOS.userId?.phone || 'NO SECURE LINE'}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="neo-card p-4 bg-white border-2 border-black shadow-neo-sm">
                  <p className="section-label mb-2">Device Status</p>
                  <div className="flex items-center gap-3">
                    <Battery className={`w-6 h-6 ${selectedSOS.batteryPercent < 20 ? 'text-danger' : 'text-success'}`} />
                    <span className="text-2xl font-black">{selectedSOS.batteryPercent !== undefined ? `${selectedSOS.batteryPercent}%` : '??%'}</span>
                  </div>
                </div>
                <div className="neo-card p-4 bg-white border-2 border-black shadow-neo-sm">
                  <p className="section-label mb-2">Response State</p>
                  <StatusBadge status={selectedSOS.status} />
                </div>
              </div>

              {selectedSOS.location && (
                <div className="neo-card p-4 bg-black text-white border-2 border-black shadow-neo-sm">
                  <p className="section-label mb-3 text-primary">Live Geofence Coordinates</p>
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-lg font-black tracking-tighter text-primary">
                      {selectedSOS.location.lat.toFixed(6)}<br/>{selectedSOS.location.lng.toFixed(6)}
                    </p>
                    <a
                      href={`https://maps.google.com/?q=${selectedSOS.location.lat},${selectedSOS.location.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary bg-primary text-black border-white shadow-[4px_4px_0px_0px_#fff] px-4 py-2 text-xs font-black uppercase flex items-center gap-2"
                    >
                      <Navigation className="w-4 h-4" />
                      DEPLOY MAPS
                    </a>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 pt-6 border-t-[3px] border-black">
                {selectedSOS.status === 'active' ? (
                  <div className="flex gap-4">
                    <button
                      disabled={isPending}
                      onClick={() => updateStatus({ id: selectedSOS._id, status: 'acknowledged' })}
                      className="btn-neo bg-primary flex-1 h-16 text-sm"
                    >
                      ACKNOWLEDGE
                    </button>
                    <button
                      disabled={isPending}
                      onClick={() => updateStatus({ id: selectedSOS._id, status: 'resolved' })}
                      className="btn-success flex-1 h-16 text-sm"
                    >
                      RESOLVE THREAT
                    </button>
                  </div>
                ) : (
                  <button
                    disabled={isPending}
                    onClick={() => updateStatus({ id: selectedSOS._id, status: 'active' })}
                    className="btn-danger w-full h-16 text-sm"
                  >
                    RE-ACTIVATE EMERGENCY
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
