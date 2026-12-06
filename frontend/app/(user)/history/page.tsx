'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { History, Calculator, Camera, FileText, ArrowRight } from 'lucide-react';
import { userApi } from '@/lib/api';
import { format } from 'date-fns';
import { LoadingGrid, ErrorState, StatusBadge } from '@/components/shared/States';
import { useTranslation } from 'react-i18next';

export default function HistoryPage() {
  const { t } = useTranslation();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['ride-history'],
    queryFn: () => userApi.getRideHistory({ page: 1, limit: 20 }),
  });

  const history = data?.data?.history || [];

  return (
    <div className="space-y-6 max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-[28px] font-normal leading-tight mb-1">{t('history.title')}</h1>
      </div>

      {isLoading && <LoadingGrid />}
      {isError && <ErrorState onRetry={refetch} />}

      {!isLoading && !isError && history.length === 0 && (
        <div className="card p-12 text-center">
          <History className="w-16 h-16 mx-auto mb-4 text-foreground opacity-50" />
          <h2 className="font-display font-semibold text-2xl mb-2">{t('history.empty')}</h2>
          <p className="font-semibold text-muted-foreground">{t('history.emptySubtitle')}</p>
        </div>
      )}

      {!isLoading && !isError && history.length > 0 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          {history.map((entry: any, i: number) => {
            const isComplaint = !!entry.complaintId;
            const isScan = !!entry.scanId;
            
            let bgClass = 'bg-white';
            let icon = <Calculator className="w-6 h-6" />;
            let title = t('nav.estimateFare');
            
            if (isComplaint) {
              bgClass = 'bg-warning/20';
              icon = <FileText className="w-6 h-6 text-warning" />;
              title = t('complaint.title');
            } else if (isScan) {
              bgClass = 'bg-info/10';
              icon = <Camera className="w-6 h-6 text-info" />;
              title = t('scan.title');
            }

            return (
              <motion.div
                key={entry._id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className={`card p-4 ${bgClass} shadow-soft transition-all`}
              >
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-white rounded-2xl">
                    {icon}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="font-display font-semibold text-lg">
                        {title}
                      </span>
                      {entry.verdict && (
                        <span className={`px-2 py-0.5 border border-line rounded-xl font-semibold text-[10px] uppercase ${
                          entry.verdict === 'fair' ? 'bg-success text-black' :
                          entry.verdict === 'slightly_high' ? 'bg-warning text-black' :
                          'bg-danger text-white'
                        }`}>
                          {t(`verification.${entry.verdict === 'fair' ? 'fair' : entry.verdict === 'slightly_high' ? 'slightlyHigh' : 'overcharged'}`)}
                        </span>
                      )}
                    </div>

                    {(entry.route?.pickup || entry.route?.dropoff) && (
                      <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground truncate mb-2">
                        <span>{entry.route.pickup || '?'}</span>
                        <ArrowRight className="w-4 h-4 flex-shrink-0" />
                        <span>{entry.route.dropoff || '?'}</span>
                      </div>
                    )}

                    <div className="flex items-center gap-4 mt-2">
                      {entry.totalFare && (
                        <span className="font-semibold text-foreground bg-white px-2 py-0.5 border border-line rounded-xl">
                          ₹{entry.totalFare}
                        </span>
                      )}
                      {entry.complaintId?.status && (
                        <StatusBadge status={entry.complaintId.status} />
                      )}
                      <span className="text-xs font-semibold text-muted-foreground ml-auto">
                        {format(new Date(entry.createdAt), 'dd MMM yy, hh:mm a')}
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      )}
    </div>
  );
}
