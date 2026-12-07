'use client';

// Autos with 3 or more complaints in 90 days, for the RTO to act on. Signed PDF for the police, or a spreadsheet.
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Download, FileText } from '@/components/icons';
import { adminApi } from '@/lib/api';
import { LoadingGrid } from '@/components/shared/States';
import { prettyPlate } from '@/lib/plate';
import { autoDossierPdf, offendersPdf } from '@/lib/reports';
import { useToast } from '@/components/shared/Toast';

export default function OffendersPage() {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const { data = [], isLoading } = useQuery({ queryKey: ['admin-offenders'], queryFn: adminApi.getOffenders, refetchInterval: 30_000 });
  const run = async (key: string, job: () => Promise<{ docId: string }>) => {
    setBusy(key);
    try { const s = await job(); toast.success('Signed PDF downloaded', s.docId); }
    catch (e: any) { toast.error('Could not make the PDF', e?.message); }
    finally { setBusy(null); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] leading-tight">Repeat offenders</h1>
          <p className="text-muted-foreground mt-1">Autos with 3 or more complaints in the last 90 days</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => adminApi.downloadOffendersCsv()} disabled={!data.length} className="h-11 px-4 rounded-xl bg-white font-semibold flex items-center gap-2">
            <Download className="w-5 h-5" /> CSV
          </button>
          <button onClick={() => run('all', () => offendersPdf(data))} disabled={!data.length || !!busy} className="h-11 px-5 rounded-xl bg-black text-white font-semibold flex items-center gap-2">
            <FileText className="w-5 h-5" /> {busy === 'all' ? 'Signing…' : 'Signed PDF'}
          </button>
        </div>
      </div>

      {isLoading ? <LoadingGrid /> : data.length === 0 ? (
        <p className="rounded-2xl bg-white px-5 py-10 text-center text-muted-foreground">No repeat offenders. Autos show up here after their third complaint.</p>
      ) : (
        <section className="rounded-2xl bg-white overflow-hidden">
          <table className="w-full text-[15px]">
            <thead className="text-left text-sm text-muted-foreground border-b border-line">
              <tr>
                <th className="px-5 py-3 font-medium">Auto</th><th className="px-5 py-3 font-medium text-right">Complaints</th><th className="px-5 py-3 font-medium text-right">Refusals</th>
                <th className="px-5 py-3 font-medium text-right">Overcharging</th><th className="px-5 py-3 font-medium text-right">Rating</th><th className="px-5 py-3 font-medium">Last complaint</th><th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.map((o) => (
                <tr key={o.plate}>
                  <td className="px-5 py-3.5 font-semibold tracking-wide whitespace-nowrap">{prettyPlate(o.plate)}</td>
                  <td className="px-5 py-3.5 text-right font-bold text-danger tabular">{o.complaints}</td>
                  <td className="px-5 py-3.5 text-right tabular">{o.refusals}</td>
                  <td className="px-5 py-3.5 text-right tabular">{o.overcharging}</td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">{o.rating != null ? `${o.rating} ★ (${o.reviews})` : '–'}</td>
                  <td className="px-5 py-3.5 whitespace-nowrap text-muted-foreground">{format(new Date(o.last), 'd MMM yyyy')}</td>
                  <td className="px-5 py-2 text-right">
                    <button onClick={() => run(o.plate, () => autoDossierPdf(o.plate))} disabled={!!busy} className="h-9 px-3 rounded-lg border border-line text-sm font-semibold inline-flex items-center gap-1.5">
                      <FileText className="w-4 h-4" /> {busy === o.plate ? 'Signing…' : 'Dossier PDF'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
