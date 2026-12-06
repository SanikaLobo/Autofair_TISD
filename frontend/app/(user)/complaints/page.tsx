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
          <h1 className="text-[28px] font-normal leading-tight mb-1">{t('nav.complaints')}</h1>
        </div>
        <Link href="/complaints/new" className="btn-dark h-11 min-h-11 px-4 text-sm whitespace-nowrap">
          <Plus className="w-4 h-4" />
          {t('complaint.title')}
        </Link>
      </div>

      {isLoading && <LoadingGrid />}
      {isError && <ErrorState onRetry={refetch} />}

      {!isLoading && !isError && complaints.length === 0 && (
        <div className="card p-12 text-center">
          <FileText className="w-16 h-16 mx-auto mb-4 text-foreground opacity-50" />
          <h2 className="font-display font-semibold text-2xl mb-2">{t('complaint.none')}</h2>
          <p className="font-semibold text-muted-foreground mb-6">Your complaints will appear here after submission.</p>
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
              className="card p-4 transition-all group"
            >
              <div className="flex items-start gap-4">
                <div className={`p-3 rounded-2xl flex-shrink-0 ${
                  complaint.type === 'sos' ? 'bg-danger' :
                  complaint.type === 'fare' ? 'bg-primary' : 'bg-warning'
                }`}>
                  <AlertTriangle className={`w-5 h-5 ${
                    complaint.type === 'sos' ? 'text-white' : 'text-black'
                  }`} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    <span className="inline-block font-semibold text-lg first-letter:uppercase">
                      {complaint.type} complaint
                    </span>
                    <StatusBadge status={complaint.status} />
                    <PriorityBadge priority={complaint.priority} />
                  </div>

                  {complaint.verdict && (
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs font-semibold uppercase opacity-70">Verdict:</span>
                      <span className={`px-2 py-0.5 border border-line rounded-xl font-semibold text-[10px] uppercase ${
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
                      <div className="text-xs font-semibold uppercase bg-surface px-2 border border-line rounded-xl">
                        Expected: ₹{complaint.expectedFare}
                      </div>
                      <div className="text-xs font-semibold uppercase bg-surface px-2 border border-line rounded-xl">
                        Charged: ₹{complaint.actualFare}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-line/5">
                    <p className="text-xs font-mono font-semibold uppercase tracking-wider">{complaint.autoPlate || 'NO PLATE'}</p>
                    <p className="text-[10px] font-semibold text-muted-foreground uppercase">
                      {format(new Date(complaint.createdAt), 'dd MMM yyyy, hh:mm a')}
                    </p>
                  </div>
                </div>

                <ChevronRight className="w-5 h-5 text-foreground mt-2 group-hover:translate-x-1 transition-transform flex-shrink-0" />
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
}
