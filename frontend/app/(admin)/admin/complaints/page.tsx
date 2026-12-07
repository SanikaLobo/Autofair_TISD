'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { FileText, Filter, Search, ChevronDown, AlertTriangle, X } from '@/components/icons';
import { complaintPdf } from '@/lib/reports';
import { adminApi } from '@/lib/api';
import { LoadingGrid, StatusBadge, PriorityBadge, EmptyState } from '@/components/shared/States';
import { useToast } from '@/components/shared/Toast';
import { format } from 'date-fns';

const STATUS_OPTIONS = ['pending', 'in_progress', 'resolved', 'cleared'];
const TYPE_OPTIONS = ['fare', 'misconduct'];

export default function AdminComplaintsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [selectedComplaint, setSelectedComplaint] = useState<any>(null);
  const [filters, setFilters] = useState({ type: '', status: '', search: '' });
  const [newStatus, setNewStatus] = useState('');
  const [adminNotes, setAdminNotes] = useState('');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin-complaints', filters],
    queryFn: () => adminApi.getComplaints({
      type: filters.type || undefined,
      status: filters.status || undefined,
      search: filters.search || undefined,
      limit: 30,
    }),
    refetchInterval: 15000,
  });

  const { mutate: updateStatus, isPending } = useMutation({
    mutationFn: ({ id, status, notes }: { id: string; status: string; notes?: string }) =>
      adminApi.updateComplaintStatus(id, { status, adminNotes: notes }),
    onSuccess: () => {
      toast.success('Status updated');
      queryClient.invalidateQueries({ queryKey: ['admin-complaints'] });
      setSelectedComplaint(null);
    },
    onError: (err: any) => toast.error('Update failed', err.message),
  });

  const complaints = data?.data?.complaints || [];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[32px] leading-tight mb-1">Reports</h1>
          <p className="section-label">
            {data?.data?.pagination?.total || 0} reports from passengers
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-4 items-center">
        <div className="relative flex-1 min-w-[280px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-foreground z-10" />
          <input
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            placeholder="Search by name, plate, or description..."
            className="field pl-11 py-2 text-sm focus:shadow-soft focus:border-primary"
          />
        </div>

        <div className="flex gap-4 w-full md:w-auto">
          <select
            value={filters.type}
            onChange={(e) => setFilters({ ...filters, type: e.target.value })}
            className="field py-2 text-sm w-full md:w-40 font-semibold"
          >
            <option value="">All Types</option>
            {TYPE_OPTIONS.map(t => <option key={t} value={t}>{t}</option>)}
          </select>

          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            className="field py-2 text-sm w-full md:w-40 font-semibold"
          >
            <option value="">All Status</option>
            {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </select>
        </div>

        {(filters.type || filters.status || filters.search) && (
          <button 
            onClick={() => setFilters({ type: '', status: '', search: '' })} 
            className="btn-dark bg-danger text-white px-4 py-2 text-xs h-11"
          >
            <X className="w-4 h-4" /> Reset
          </button>
        )}
      </div>

      {isLoading && <LoadingGrid />}

      {!isLoading && complaints.length === 0 && (
        <EmptyState
          title="No complaints found"
          subtitle="The system is clear. No matching records in current view."
          icon={<FileText className="w-10 h-10" />}
        />
      )}

      {!isLoading && complaints.length > 0 && (
        <div className="space-y-4">
          {complaints.map((complaint: any) => (
            <motion.div
              key={complaint._id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="card p-5 cursor-pointer hover:translate-x-2 transition-transform group"
              onClick={() => {
                setSelectedComplaint(complaint);
                setNewStatus(complaint.status);
                setAdminNotes(complaint.adminNotes || '');
              }}
            >
              <div className="flex items-start gap-4">
                <div className={`w-14 h-14 rounded-2xl flex-shrink-0 flex items-center justify-center ${
                  complaint.type === 'fare' ? 'bg-primary' : 'bg-danger text-white'
                }`}>
                  <AlertTriangle className="w-7 h-7" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 flex-wrap mb-2">
                    <span className="font-display font-semibold text-lg leading-none">
                      {complaint.categories?.includes('refusal_to_go') ? 'Refused to go' : complaint.type === 'fare' ? 'Overcharged' : 'Misconduct'}
                    </span>
                    <StatusBadge status={complaint.status} />
                    <PriorityBadge priority={complaint.priority} />
                  </div>

                  <div className="grid md:grid-cols-3 gap-4 mb-2">
                    <div className="flex flex-col">
                      <span className="text-[10px] font-semibold text-muted-foreground">User</span>
                      <span className="text-sm font-semibold truncate">{complaint.userId?.name || 'Anonymous'}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[10px] font-semibold text-muted-foreground">Vehicle</span>
                      <span className="text-sm font-mono font-semibold">{complaint.autoPlate || 'N/A'}</span>
                    </div>
                    {complaint.actualFare && (
                      <div className="flex flex-col">
                        <span className="text-[10px] font-semibold text-muted-foreground">Fare Delta</span>
                        <span className="text-sm font-semibold text-danger">₹{complaint.expectedFare} → ₹{complaint.actualFare}</span>
                      </div>
                    )}
                  </div>

                  <p className="text-[11px] font-semibold text-muted-foreground mt-2">
                    Reported: {format(new Date(complaint.createdAt), 'dd MMM yyyy · hh:mm a')}
                  </p>
                </div>

                <div className="hidden sm:flex flex-col items-end gap-2">
                  {complaint.verdict && (
                    <span className={`pill border px-3 py-1 text-[10px] ${
                      complaint.verdict === 'fair' ? 'bg-success' :
                      complaint.verdict === 'slightly_high' ? 'bg-primary' : 'bg-danger text-white'
                    }`}>
                      VERDICT: {complaint.verdict.replace('_', ' ')}
                    </span>
                  )}
                  <div className="btn-dark p-2 bg-ink text-white group-hover:bg-primary group-hover:text-black transition-colors">
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {selectedComplaint && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          onClick={() => setSelectedComplaint(null)}>
          <motion.div
            initial={{ scale: 0.9, opacity: 0, rotate: -1 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            className="bg-white rounded-2xl p-8 max-w-xl w-full max-h-[90vh] overflow-y-auto relative"
            onClick={e => e.stopPropagation()}
          >
            <button 
              className="absolute top-4 right-4 p-2 border border-line rounded-xl hover:bg-danger hover:text-white transition-colors"
              onClick={() => setSelectedComplaint(null)}
            >
              <X className="w-6 h-6" />
            </button>

            <div className="mb-8 border-b-4 border-line pb-4">
              <h2 className="font-semibold text-2xl">Report</h2>
              <p className="text-xs font-semibold text-muted-foreground mt-1">{selectedComplaint.autoPlate || 'No auto number'}</p>
            </div>

            <div className="space-y-6">
              {/* User Info */}
              <div className="card p-4 bg-surface-2">
                <p className="section-label mb-3">Passenger</p>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 border border-line rounded-xl bg-white flex items-center justify-center font-semibold text-xl shadow-soft">
                    {selectedComplaint.userId?.name?.charAt(0)}
                  </div>
                  <div>
                    <p className="text-lg font-semibold leading-tight">{selectedComplaint.userId?.name}</p>
                    <p className="text-xs font-semibold text-muted-foreground">{selectedComplaint.userId?.email}</p>
                  </div>
                </div>
              </div>

              {/* Fare Info */}
              {selectedComplaint.actualFare && (
                <div className="card p-4 bg-primary/10">
                  <p className="section-label mb-3 text-primary">Fare</p>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="border-r border-line/10">
                      <p className="text-[10px] font-semibold text-muted-foreground">Expected</p>
                      <p className="text-xl font-semibold">₹{selectedComplaint.expectedFare}</p>
                    </div>
                    <div className="border-r border-line/10">
                      <p className="text-[10px] font-semibold text-muted-foreground">Actual</p>
                      <p className="text-xl font-semibold text-danger">₹{selectedComplaint.actualFare}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold text-muted-foreground">Overcharge</p>
                      <p className="text-xl font-semibold text-danger">+₹{selectedComplaint.difference}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Description */}
              <div className="card p-4">
                <p className="section-label mb-2">What they said</p>
                <p className="text-sm font-medium leading-relaxed italic">"{selectedComplaint.description || 'No description provided.'}"</p>
                {selectedComplaint.descriptionEn && <p className="text-sm leading-relaxed mt-2"><span className="section-label">English</span> {selectedComplaint.descriptionEn}</p>}
              </div>

              <button onClick={async () => { try { const d = await complaintPdf(selectedComplaint); toast.success('Signed PDF downloaded', d.docId); } catch (e: any) { toast.error('Could not make the PDF', e?.message); } }}
                className="w-full h-12 rounded-xl bg-black text-white font-semibold flex items-center justify-center gap-2">
                <FileText className="w-5 h-5" /> Signed PDF for police
              </button>

              {/* Photos the passenger attached */}
              {[selectedComplaint.meterImage, ...(selectedComplaint.images || [])].filter(Boolean).length > 0 && (
                <div className="card p-4">
                  <p className="section-label mb-2">Photos</p>
                  <div className="grid grid-cols-3 gap-2">
                    {[selectedComplaint.meterImage, ...(selectedComplaint.images || [])].filter(Boolean).map((src: string, i: number) => (
                      <a key={i} href={src} target="_blank" rel="noreferrer" className="block aspect-square rounded-xl overflow-hidden bg-surface-2">
                        <img src={src} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Action Form */}
              <div className="card p-6 bg-ink text-white">
                <p className="section-label mb-4 text-primary">Action</p>
                
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-white/70">Status</label>
                    <select
                      value={newStatus}
                      onChange={(e) => setNewStatus(e.target.value)}
                      className="w-full bg-white text-foreground border border-primary p-3 font-semibold text-sm focus:ring-0"
                    >
                      {STATUS_OPTIONS.map(s => (
                        <option key={s} value={s}>{s.replace('_', ' ')}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-white/70">What was done</label>
                    <textarea
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="e.g. Driver called to the RTO office and warned"
                      rows={4}
                      className="w-full bg-white text-foreground border border-primary p-3 font-medium text-sm resize-none focus:ring-0"
                    />
                  </div>

                  <button
                    disabled={isPending}
                    onClick={() => updateStatus({
                      id: selectedComplaint._id,
                      status: newStatus,
                      notes: adminNotes,
                    })}
                    className="btn-primary w-full h-14 text-lg border-white shadow-soft active:shadow-none translate-y-0 active:translate-y-1 active:translate-x-1"
                  >
                    {isPending ? 'Saving…' : 'Save'}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
