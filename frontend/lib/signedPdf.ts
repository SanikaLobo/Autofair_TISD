// Signed PDF reports from the command center, ready to hand to the police.
// Each PDF: letterhead, document ID and time (IST), a spaced table of entries, an "AutoFair · Authorised" watermark
// on every page, and a signature block (Ed25519 signature of the exact report content, made by the
// command center's key) with a QR code to the verify page.
import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import QRCode from 'qrcode';
import { api } from './api';

export interface ReportSpec {
  kind: string;              // offenders | auto-dossier | complaint
  title: string;             // big title on the page
  subtitle: string;          // one line under it
  summary: Array<[string, string | number]>;  // small boxes under the title
  columns: string[];
  rows: Array<Array<string | number>>;
  notes?: string[];          // short lines printed above the signature
  fileName: string;          // without extension
}

interface Signature { docId: string; sha256: string; signature: string; keyFingerprint: string; signedAt: string; algorithm: string; offline?: boolean }

const ist = (d: Date) => d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
/** File-name timestamp, e.g. 2026-12-07_2141 (IST) */
export const stamp = (d = new Date()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}_${p.hour}${p.minute}`;
};

const sign = async (spec: ReportSpec, generatedAt: string): Promise<Signature> => {
  const content = { title: spec.title, generatedAt, columns: spec.columns, rows: spec.rows };
  const r = await api.post('/verify/sign', { kind: spec.kind, title: spec.title, content });
  return r.data.data;
};

const download = (doc: jsPDF, name: string) => {
  const blob = doc.output('blob');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${name}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};

// The PDF's built-in font has no ₹ or Devanagari: write "Rs" and keep text to Latin
const clean = (v: string | number) => String(v).replace(/₹\s?/g, 'Rs ').replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '').replace(/\s{2,}/g, ' ').trim();

export async function downloadSignedPdf(input: ReportSpec) {
  const spec: ReportSpec = { ...input, title: clean(input.title), subtitle: clean(input.subtitle),
    summary: input.summary.map(([k, v]) => [clean(k), clean(v)]), rows: input.rows.map((r) => r.map(clean)), notes: input.notes?.map(clean) };
  const now = new Date();
  const generatedAt = now.toISOString();
  const sig = await sign(spec, generatedAt);
  const verifyUrl = `${window.location.origin}/verify?id=${sig.docId}`;
  const qr = await QRCode.toDataURL(verifyUrl, { margin: 0, width: 240 });

  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, M = 16;

  // ── letterhead
  doc.setFillColor(255, 200, 0); doc.rect(0, 0, W, 3, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setTextColor(0);
  doc.text('AutoFair', M, 16);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(90);
  doc.text('RTO Command Center  |  Mumbai', M, 21);
  doc.setFontSize(9); doc.setTextColor(60);
  doc.text(`Document ID: ${sig.docId}`, W - M, 14, { align: 'right' });
  doc.text(`Generated: ${ist(now)} IST`, W - M, 19, { align: 'right' });
  doc.setDrawColor(220); doc.line(M, 26, W - M, 26);

  // ── title
  doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(0);
  doc.text(spec.title, M, 37);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(90);
  doc.text(doc.splitTextToSize(spec.subtitle, W - 2 * M), M, 43);

  // ── summary boxes
  let y = 50;
  if (spec.summary.length) {
    const bw = (W - 2 * M - (spec.summary.length - 1) * 4) / spec.summary.length;
    spec.summary.forEach(([label, value], i) => {
      const x = M + i * (bw + 4);
      doc.setFillColor(245, 245, 243); doc.roundedRect(x, y, bw, 18, 2, 2, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(0); doc.text(String(value), x + 4, y + 8.5);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(100); doc.text(label, x + 4, y + 14);
    });
    y += 26;
  }

  // ── entries
  autoTable(doc, {
    startY: y,
    head: [spec.columns],
    body: spec.rows.map((r) => r.map(String)),
    margin: { left: M, right: M, bottom: 22 },
    styles: { font: 'helvetica', fontSize: 9, cellPadding: { top: 3, bottom: 3, left: 2.5, right: 2.5 }, textColor: 20, lineColor: [228, 228, 226], lineWidth: 0.2, valign: 'middle' },
    headStyles: { fillColor: [20, 20, 20], textColor: 255, fontStyle: 'bold', fontSize: 8.5 },
    alternateRowStyles: { fillColor: [250, 250, 248] },
    columnStyles: { 0: { cellWidth: 9, halign: 'center', textColor: 110 } },
  });
  y = (doc as any).lastAutoTable.finalY + 8;

  // ── notes + signature block (kept together on one page)
  const notes = spec.notes || [];
  const needed = 12 + notes.length * 5 + 58;
  if (y + needed > 297 - 24) { doc.addPage(); y = 20; }
  if (notes.length) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(70);
    notes.forEach((n) => { const lines = doc.splitTextToSize(n, W - 2 * M); doc.text(lines, M, y); y += lines.length * 4.6; });
    y += 3;
  }
  doc.setDrawColor(0); doc.setLineWidth(0.4); doc.roundedRect(M, y, W - 2 * M, 54, 2, 2);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(0);
  doc.text(sig.offline ? 'Signed (offline demo key)' : 'Digitally signed', M + 5, y + 8);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(50);
  const info: Array<[string, string]> = [
    ['Signed by', 'AutoFair RTO Command Center'],
    ['Signed at', `${ist(new Date(sig.signedAt))} IST`],
    ['Method', `${sig.algorithm} signature of the SHA-256 fingerprint of this report's entries`],
    ['Key', sig.keyFingerprint],
    ['Fingerprint', sig.sha256],
  ];
  info.forEach(([k, v], i) => { doc.setTextColor(120); doc.text(k, M + 5, y + 15 + i * 5.2); doc.setTextColor(20); doc.text(v, M + 27, y + 15 + i * 5.2); });
  doc.setFont('courier', 'normal'); doc.setFontSize(6.5); doc.setTextColor(90);
  doc.text(doc.splitTextToSize(`Signature: ${sig.signature}`, W - 2 * M - 52), M + 5, y + 43);
  doc.addImage(qr, 'PNG', W - M - 38, y + 6, 33, 33);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(80);
  doc.text('Scan to verify', W - M - 21.5, y + 44, { align: 'center' });

  // ── on every page: watermark + footer
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.saveGraphicsState();
    doc.setGState(new (doc as any).GState({ opacity: 0.07 }));
    doc.setFont('helvetica', 'bold'); doc.setFontSize(46); doc.setTextColor(0);
    const wm = 'AUTOFAIR  AUTHORISED', half = doc.getTextWidth(wm) / 2, a = (35 * Math.PI) / 180;
    doc.text(wm, W / 2 - half * Math.cos(a), 150 + half * Math.sin(a), { angle: 35 }); // centred on the page
    doc.restoreGraphicsState();
    doc.setDrawColor(220); doc.setLineWidth(0.2); doc.line(M, 297 - 16, W - M, 297 - 16);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(110);
    doc.text(`${sig.docId}  |  Verify: ${verifyUrl}`, M, 297 - 10.5);
    doc.text(`Page ${i} of ${pages}`, W - M, 297 - 10.5, { align: 'right' });
    doc.text('Any change to the entries in this report breaks its digital signature.', M, 297 - 6.5);
  }
  download(doc, `${spec.fileName}_${stamp(now)}`);
  return sig;
}
