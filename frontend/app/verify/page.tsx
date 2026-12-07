'use client';

// Public check for a signed AutoFair PDF: type or scan its document ID.
import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { format } from 'date-fns';
import { api } from '@/lib/api';
import { CheckCircle, XCircle } from '@/components/icons';

type Result = { valid: boolean; docId: string; title: string; rows: number; sha256: string; keyFingerprint: string; signedAt: string; algorithm: string } | 'missing' | null;

function Verify() {
  const params = useSearchParams();
  const [id, setId] = useState(params.get('id') || '');
  const [res, setRes] = useState<Result>(null);
  const [busy, setBusy] = useState(false);
  const check = async (docId: string) => {
    if (!docId.trim()) return;
    setBusy(true);
    try { setRes((await api.get(`/verify/${encodeURIComponent(docId.trim())}`)).data.data); } catch { setRes('missing'); }
    setBusy(false);
  };
  useEffect(() => { const q = params.get('id'); if (q) void check(q); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main className="min-h-screen bg-background flex items-start justify-center px-5 py-16">
      <div className="w-full max-w-lg space-y-5">
        <div>
          <p className="font-bold text-lg">AutoFair</p>
          <h1 className="text-3xl font-bold mt-4">Check a signed report</h1>
          <p className="text-muted-foreground mt-1">Enter the document ID printed at the top of the PDF.</p>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); void check(id); }} className="flex gap-2">
          <input value={id} onChange={(e) => setId(e.target.value.toUpperCase())} placeholder="AF-20261207-1A2B3C" className="flex-1 h-12 rounded-xl bg-white px-4 font-semibold tracking-wide outline-none focus:ring-2 focus:ring-black" />
          <button className="h-12 px-5 rounded-xl bg-black text-white font-semibold" disabled={busy}>{busy ? 'Checking…' : 'Check'}</button>
        </form>
        {res === 'missing' && (
          <div className="rounded-2xl bg-white p-5 flex gap-3">
            <XCircle className="w-7 h-7 text-danger shrink-0" />
            <div><p className="font-bold text-lg">Not issued by this command center</p><p className="text-muted-foreground">No report has this ID. Treat the document as not genuine.</p></div>
          </div>
        )}
        {res && res !== 'missing' && (
          <div className="rounded-2xl bg-white p-5 space-y-4">
            <div className="flex gap-3">
              {res.valid ? <CheckCircle className="w-7 h-7 text-success shrink-0" /> : <XCircle className="w-7 h-7 text-danger shrink-0" />}
              <div>
                <p className="font-bold text-lg">{res.valid ? 'Genuine report' : 'Signature does not match'}</p>
                <p className="text-muted-foreground">{res.title} · {res.rows} entries</p>
              </div>
            </div>
            <dl className="grid grid-cols-[110px_1fr] gap-y-2 text-[15px]">
              <dt className="text-muted-foreground">Signed</dt><dd>{format(new Date(res.signedAt), 'd MMM yyyy, h:mm a')}</dd>
              <dt className="text-muted-foreground">Method</dt><dd>{res.algorithm}</dd>
              <dt className="text-muted-foreground">Key</dt><dd className="tabular">{res.keyFingerprint}</dd>
              <dt className="text-muted-foreground">Fingerprint</dt><dd className="break-all text-sm tabular">{res.sha256}</dd>
            </dl>
            <p className="text-sm text-muted-foreground">The fingerprint must match the one printed in the PDF&apos;s signature box. If any entry was edited, it won&apos;t.</p>
          </div>
        )}
      </div>
    </main>
  );
}

export default function VerifyPage() {
  return <Suspense><Verify /></Suspense>;
}
