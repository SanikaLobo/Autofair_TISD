'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Plus, FileText, AlertTriangle, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { complaintApi } from '@/lib/api';
import { LoadingGrid, StatusBadge, PriorityBadge } from '@/components/shared/States';
import { ErrorState } from '@/components/shared/States';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';

export default function ComplaintsPage() {
  const { t } = useTranslation();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['my-complaints'],
    queryFn: () => complaintApi.getMy({ page: 1, limit: 20 }),
  });

  const complaints = data?.data?.complaints || [];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-black uppercase mb-1">{t('nav.complaints')}</h1>
          <p className="text-black font-bold bg-white inline-block px-2 border-2 border-black shadow-neo-sm">
            {t('home.subtitle')}
          </p>
        </div>
        <Link href="/complaints/new" className="btn-primary py-2.5 px-4 text-sm flex items-center gap-2 shadow-[2px_2px_0px_0px_#000]">
          <Plus className="w-4 h-4" />
          {t('complaint.title')}
        </Link>
      </div>

      {isLoading && <LoadingGrid />}
      {isError && <ErrorState onRetry={refetch} />}

      {!isLoading && !isError && complaints.length === 0 && (
        <div className="neo-card p-12 bg-white text-center border-[3px] border-black shadow-[6px_6px_0px_0px_#000]">
          <FileText className="w-16 h-16 mx-auto mb-4 text-black opacity-50" />
          <h2 className="font-display font-black text-2xl uppercase mb-2">{t('complaint.none')}</h2>
          <p className="font-bold text-muted-foreground mb-6">Your complaints will appear here after submission.</p>
          <Link href="/complaints/new" className="btn-primary inline-flex items-center gap-2">
            <Plus className="w-4 h-4" />
            File First Complaint
          </Link>
        </div>
      )}

      {!isLoading && !isError && complaints.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="space-y-4"
        >
          {complaints.map((complaint: any, i: number) => (
            <motion.div
              key={complaint._id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="neo-card p-4 bg-white border-[3px] border-black shadow-[4px_4px_0px_0px_#000] hover:-translate-y-1 transition-all group"
            >
              <div className="flex items-start gap-4">
                <div className={`p-3 border-2 border-black shadow-neo-sm flex-shrink-0 ${
                  complaint.type === 'sos' ? 'bg-danger' :
                  complaint.type === 'fare' ? 'bg-primary' : 'bg-warning'
                }`}>
                  <AlertTriangle className={`w-5 h-5 ${
                    complaint.type === 'sos' ? 'text-white' : 'text-black'
                  }`} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    <span className="font-display font-black uppercase tracking-tight text-lg">
                      {complaint.type} Complaint
                    </span>
                    <StatusBadge status={complaint.status} />
                    <PriorityBadge priority={complaint.priority} />
                  </div>

                  {complaint.verdict && (
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs font-bold uppercase opacity-70">Verdict:</span>
                      <span className={`px-2 py-0.5 border-2 border-black font-bold text-[10px] uppercase ${
                        complaint.verdict === 'fair' ? 'bg-success text-black' :
                        complaint.verdict === 'slightly_high' ? 'bg-warning text-black' :
                        'bg-danger text-white'
                      }`}>
                        {complaint.verdict.replace('_', ' ')}
                      </span>
                    </div>
                  )}

                  {complaint.actualFare && complaint.expectedFare && (
                    <div className="flex gap-4 mb-2">
                      <div className="text-xs font-bold uppercase bg-surface px-2 border-2 border-black">
                        Expected: ₹{complaint.expectedFare}
                      </div>
                      <div className="text-xs font-bold uppercase bg-surface px-2 border-2 border-black">
                        Charged: ₹{complaint.actualFare}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between mt-3 pt-3 border-t-2 border-black/5">
                    <p className="text-xs font-mono font-bold uppercase tracking-wider">{complaint.autoPlate || 'NO PLATE'}</p>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">
                      {format(new Date(complaint.createdAt), 'dd MMM yyyy, hh:mm a')}
                    </p>
                  </div>
                </div>

                <ChevronRight className="w-5 h-5 text-black mt-2 group-hover:translate-x-1 transition-transform flex-shrink-0" />
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
}
