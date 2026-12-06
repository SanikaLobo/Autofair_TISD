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
        <h1 className="font-display text-3xl font-black uppercase mb-1">{t('history.title')}</h1>
        <p className="text-black font-bold bg-white inline-block px-2 border-2 border-black shadow-neo-sm">
          {t('home.subtitle')}
        </p>
      </div>

      {isLoading && <LoadingGrid />}
      {isError && <ErrorState onRetry={refetch} />}

      {!isLoading && !isError && history.length === 0 && (
        <div className="neo-card p-12 bg-white text-center border-[3px] border-black shadow-[6px_6px_0px_0px_#000]">
          <History className="w-16 h-16 mx-auto mb-4 text-black opacity-50" />
          <h2 className="font-display font-black text-2xl uppercase mb-2">{t('history.empty')}</h2>
          <p className="font-bold text-muted-foreground">{t('history.emptySubtitle')}</p>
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
                className={`neo-card p-4 border-[3px] border-black ${bgClass} shadow-[4px_4px_0px_0px_#000] hover:-translate-y-1 hover:shadow-[6px_6px_0px_0px_#000] transition-all`}
              >
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-white border-2 border-black shadow-neo-sm">
                    {icon}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="font-display font-black uppercase tracking-tight text-lg">
                        {title}
                      </span>
                      {entry.verdict && (
                        <span className={`px-2 py-0.5 border-2 border-black font-bold text-[10px] uppercase ${
                          entry.verdict === 'fair' ? 'bg-success text-black' :
                          entry.verdict === 'slightly_high' ? 'bg-warning text-black' :
                          'bg-danger text-white'
                        }`}>
                          {t(`verification.${entry.verdict === 'fair' ? 'fair' : entry.verdict === 'slightly_high' ? 'slightlyHigh' : 'overcharged'}`)}
                        </span>
                      )}
                    </div>

                    {(entry.route?.pickup || entry.route?.dropoff) && (
                      <div className="flex items-center gap-2 text-sm font-bold text-muted-foreground truncate mb-2">
                        <span>{entry.route.pickup || '?'}</span>
                        <ArrowRight className="w-4 h-4 flex-shrink-0" />
                        <span>{entry.route.dropoff || '?'}</span>
                      </div>
                    )}

                    <div className="flex items-center gap-4 mt-2">
                      {entry.totalFare && (
                        <span className="font-black text-black bg-white px-2 py-0.5 border-2 border-black">
                          ₹{entry.totalFare}
                        </span>
                      )}
                      {entry.complaintId?.status && (
                        <StatusBadge status={entry.complaintId.status} />
                      )}
                      <span className="text-xs font-bold text-muted-foreground ml-auto">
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
