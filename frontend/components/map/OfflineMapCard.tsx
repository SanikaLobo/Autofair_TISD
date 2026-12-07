'use client';

// Profile card: download the Mumbai map once so the map works without internet.
import React, { useEffect, useRef, useState } from 'react';
import { MapPinned } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { downloadMumbai, deleteOfflineMap, offlineMapInfo } from '@/lib/offlineTiles';

export function OfflineMapCard() {
  const { t } = useTranslation();
  const [info, setInfo] = useState<ReturnType<typeof offlineMapInfo>>(null);
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => { setInfo(offlineMapInfo()); }, []);

  const start = async () => {
    abort.current = new AbortController();
    setProgress([0, 1]);
    await downloadMumbai((d, n) => setProgress([d, n]), abort.current.signal).catch(() => {});
    setProgress(null);
    setInfo(offlineMapInfo());
  };

  const remove = async () => { await deleteOfflineMap(); setInfo(null); };

  return (
    <div className="card p-6 space-y-3">
      <div className="flex items-center gap-2">
        <MapPinned className="w-5 h-5 text-muted-foreground" aria-hidden="true" />
        <h3 className="section-label mb-0">{t('offline.title')}</h3>
      </div>
      <p className="text-sm text-muted-foreground">
        {info ? t('offline.ready', { mb: Math.round(info.bytes / 1e6) }) : t('offline.hint')}
      </p>
      {progress ? (
        <>
          <div className="h-2 rounded-full bg-surface-2 overflow-hidden" role="progressbar" aria-valuenow={progress[0]} aria-valuemax={progress[1]}>
            <div className="h-full bg-success transition-[width]" style={{ width: `${(100 * progress[0]) / progress[1]}%` }} />
          </div>
          <button onClick={() => abort.current?.abort()} className="btn-ghost w-full">{t('common.cancel')}</button>
        </>
      ) : info ? (
        <button onClick={remove} className="btn-ghost w-full">{t('offline.remove')}</button>
      ) : (
        <button onClick={start} className="btn-dark w-full">{t('offline.download')}</button>
      )}
    </div>
  );
}
