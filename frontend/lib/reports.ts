// The signed PDF reports the RTO can hand to the police.
import { format } from 'date-fns';
import { adminApi, type Offender } from './api';
import { prettyPlate } from './plate';
import { downloadSignedPdf } from './signedPdf';

const KIND = (c: any) => c.categories?.includes('refusal_to_go') ? 'Refused to go'
  : c.type === 'fare' ? 'Overcharged' : ({ rude_behavior: 'Rude behaviour', unsafe_driving: 'Unsafe driving', harassment: 'Harassment' } as Record<string, string>)[c.categories?.[0]] || 'Misconduct';
const when = (d: string) => format(new Date(d), 'dd MMM yyyy, h:mm a');
const rs = (n?: number) => (n != null ? `Rs ${n}` : '-');

/** All autos with 3+ complaints */
export const offendersPdf = (list: Offender[]) => downloadSignedPdf({
  kind: 'offenders',
  title: 'Repeat offender report',
  subtitle: 'Auto-rickshaws with 3 or more passenger complaints in the last 90 days, as reported through AutoFair.',
  summary: [['Autos', list.length], ['Complaints', list.reduce((a, o) => a + o.complaints, 0)],
    ['Refusals', list.reduce((a, o) => a + o.refusals, 0)], ['Overcharging', list.reduce((a, o) => a + o.overcharging, 0)]],
  columns: ['#', 'Auto number', 'Complaints', 'Refusals', 'Overcharging', 'Passenger rating', 'Last complaint'],
  rows: list.map((o, i) => [i + 1, prettyPlate(o.plate), o.complaints, o.refusals, o.overcharging, o.rating != null ? `${o.rating} / 5 (${o.reviews})` : '-', format(new Date(o.last), 'dd MMM yyyy')]),
  notes: ['Each complaint was filed by a passenger in the AutoFair app with time and GPS location. Full details for any auto are in its own dossier (Repeat offenders > PDF on that row).'],
  fileName: 'AutoFair_repeat-offenders',
});

/** Every complaint against one auto, as evidence */
export const autoDossierPdf = async (plate: string) => {
  const r = await adminApi.getComplaints({ search: plate, limit: 200 });
  const list: any[] = (r?.data?.complaints || []).filter((c: any) => c.autoPlate === plate);
  const fares = list.filter((c) => c.actualFare);
  return downloadSignedPdf({
    kind: 'auto-dossier',
    title: `Complaint dossier: ${prettyPlate(plate)}`,
    subtitle: 'Every passenger complaint against this auto-rickshaw recorded in AutoFair, oldest first, with time, place and fare.',
    summary: [['Complaints', list.length], ['Refusals', list.filter((c) => c.categories?.includes('refusal_to_go')).length],
      ['Overcharged', fares.length], ['Avg. extra charged', fares.length ? `Rs ${Math.round(fares.reduce((a, c) => a + c.actualFare - c.expectedFare, 0) / fares.length)}` : '-']],
    columns: ['#', 'Date and time', 'What happened', 'Where', 'Charged / fair fare', 'Status'],
    rows: [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((c, i) => [
      i + 1, when(c.createdAt), KIND(c), c.location?.address || c.route?.pickup || '-',
      c.actualFare ? `${rs(c.actualFare)} / ${rs(c.expectedFare)}` : '-', String(c.status).replace('_', ' ')]),
    notes: ['Fair fare = official MMRTA tariff (Rs 27 for the first 1.5 km, Rs 18.22 per km after, +25% from midnight to 5 AM) for the reported route.',
      'Passenger names and phone numbers are held by the RTO and shared on request.'],
    fileName: `AutoFair_${plate}_dossier`,
  });
};

/** One complaint */
export const complaintPdf = (c: any) => downloadSignedPdf({
  kind: 'complaint',
  title: `Complaint: ${KIND(c)}${c.autoPlate ? `, ${prettyPlate(c.autoPlate)}` : ''}`,
  subtitle: `Filed by a passenger in the AutoFair app on ${when(c.createdAt)}.`,
  summary: c.actualFare ? [['Meter / charged', rs(c.actualFare)], ['Fair fare', rs(c.expectedFare)], ['Extra', rs(c.actualFare - c.expectedFare)]] : [],
  columns: ['#', 'Detail', 'Value'],
  rows: [
    ['Auto number', c.autoPlate ? prettyPlate(c.autoPlate) : 'Not given'],
    ['What happened', KIND(c)],
    ['When', when(c.createdAt)],
    ['Where', c.location?.address || (c.location?.lat ? `${c.location.lat.toFixed(5)}, ${c.location.lng.toFixed(5)}` : '-')],
    ['GPS', c.location?.lat ? `${c.location.lat.toFixed(5)}, ${c.location.lng.toFixed(5)}` : '-'],
    ['Route', c.route?.pickup ? `${c.route.pickup} to ${c.route.dropoff || '-'}` : '-'],
    ['Passenger', c.userId?.name || 'On record with the RTO'],
    ['Their words', c.description || '-'],
    ['Photos attached', String((c.images || []).length + (c.meterImage ? 1 : 0))],
    ['Status', String(c.status).replace('_', ' ')],
    ['Action taken', c.adminNotes || '-'],
  ].map((r, i) => [i + 1, ...r]),
  fileName: `AutoFair_complaint_${c.autoPlate || c._id}`,
});
