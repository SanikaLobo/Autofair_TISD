// Sample data for the command center when it runs without a server (demo builds only).
// Same people, places and plates as the Mac demo server (backend/scripts/demo-data.js), so both look alike.
import { getVerdict } from './fare';

const PEOPLE: Array<[string, string]> = [
  ['Ananya Kulkarni', '9820456711'], ['Rohit Pawar', '9867012245'], ['Farhan Shaikh', '9930187456'],
  ['Sneha Iyer', '9819934502'], ['Vikram Patil', '9769341208'], ['Mehak Arora', '9004528713'],
  ['Kunal Desai', '9821176034'], ['Ayesha Qureshi', '9892047561'],
];
const PLACES: Array<[string, number, number]> = [
  ['Bandra station (W)', 19.0544, 72.8406], ['Andheri station (E)', 19.1197, 72.8468], ['Dadar TT circle', 19.0176, 72.8562],
  ['Kurla depot', 19.0728, 72.8826], ['Ghatkopar metro', 19.0863, 72.9081], ['Powai, Hiranandani', 19.1176, 72.906],
  ['Juhu beach', 19.0988, 72.8265], ['Santacruz (W)', 19.0815, 72.841], ['Goregaon (E)', 19.1663, 72.8526],
  ['Malad (W)', 19.1872, 72.8484], ['Sion circle', 19.0434, 72.8626], ['Chembur naka', 19.0622, 72.9005],
];
const PLATES = ['MH03CD5678', 'MH02AB1234', 'MH47Z9087', 'MH04GT2231', 'MH02EN7719', 'MH03BX4410', 'MH01EF9012', 'MH46T1189'];
const REPEAT = ['MH03CD5678', 'MH47Z9087', 'MH04GT2231'];
const NOTES = ['Driver called to the RTO office and warned.', 'Meter sent for re-checking; driver fined under the MV Act.',
  'Driver refunded the extra fare to the passenger.', 'Permit holder counselled; repeat offence will be escalated.', 'Spoke to the driver and the passenger; case closed.'];

type Doc = Record<string, any>;
let cache: { users: Doc[]; complaints: Doc[]; sos: Doc[] } | null = null;

const build = () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const now = Date.now();
  const daysAgo = (d: number) => new Date(now - d * 864e5 - rnd() * 10 * 36e5);
  const near = (p: [string, number, number]) => ({ lat: p[1] + (rnd() - 0.5) * 0.004, lng: p[2] + (rnd() - 0.5) * 0.004, address: p[0] });
  const users = PEOPLE.map(([name, phone], i) => ({ _id: `u${i}`, name, phone, email: `${name.split(' ')[0].toLowerCase()}@gmail.com`, role: 'user',
    emergencyContacts: [{ name: 'Home', phone: '9820000000' }], createdAt: daysAgo(40 + i * 3).toISOString() }));
  const complaints: Doc[] = [];
  for (let i = 0; i < 40; i++) {
    const u = pick(users);
    const from = pick(PLACES), to = pick(PLACES.filter((p) => p !== from));
    const plate = i < 12 ? pick(REPEAT) : pick(PLATES);
    const kind = i % 5 === 0 ? 'refusal' : i % 7 === 0 ? 'misconduct' : 'fare';
    const created = daysAgo(Math.floor(rnd() * 28));
    const status = created.getTime() < now - 6 * 864e5 ? pick(['resolved', 'resolved', 'in_progress']) : pick(['pending', 'pending', 'in_progress']);
    const base: Doc = { _id: `c${i}`, userId: { _id: u._id, name: u.name, phone: u.phone, email: u.email }, autoPlate: plate, location: near(from), status,
      createdAt: created.toISOString(), ...(status === 'resolved' ? { adminNotes: pick(NOTES) } : {}) };
    if (kind === 'fare') {
      const expected = Math.round(27 + rnd() * 140);
      const actual = Math.round(expected * (1 + 0.05 + rnd() * 0.7));
      const v = getVerdict(expected, actual);
      complaints.push({ ...base, type: 'fare', categories: ['overcharging'], expectedFare: expected, actualFare: actual, difference: actual - expected,
        differencePercent: v.differencePercent, verdict: v.verdict, priority: v.verdict === 'likely_overcharged' ? 'high' : 'normal',
        description: `Meter showed ₹${actual}, official fare is ₹${expected}.`, route: { pickup: from[0], dropoff: to[0] } });
    } else if (kind === 'refusal') {
      complaints.push({ ...base, type: 'misconduct', categories: ['refusal_to_go'], priority: 'low', description: `Refused to go to ${to[0]}.` });
    } else {
      complaints.push({ ...base, type: 'misconduct', categories: [pick(['rude_behavior', 'unsafe_driving'])], priority: 'normal', description: 'Driver was rude and drove rashly.' });
    }
  }
  complaints.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const sosRows: Array<[number, number, string, number, string, number]> = [[3, 1, 'active', 23, 'harassment', 0.002], [5, 4, 'resolved', 61, 'unsafe', 2], [1, 10, 'resolved', 48, 'rash_driving', 5]];
  const sos = sosRows.map(([ui, pi, status, battery, reason, ago], i) => {
    const at = new Date(now - ago * 864e5);
    return { _id: `s${i}`, userId: { _id: users[ui]._id, name: users[ui].name, phone: users[ui].phone, emergencyContacts: users[ui].emergencyContacts },
      location: { ...near(PLACES[pi]), accuracy: 12 }, batteryPercent: battery, reason, status, priority: 'critical', createdAt: at.toISOString(),
      ...(status === 'resolved' ? { resolvedAt: new Date(at.getTime() + 18 * 6e4).toISOString() } : {}) };
  });
  return { users, complaints, sos };
};

const data = () => (cache ||= build());
const ok = (d: unknown) => Promise.resolve({ data: { success: true, data: d } });

/** Answers a command center request from the sample data, or null if it isn't one. */
export function adminDemo(url: string, method: string, params: Record<string, any> = {}, body: Doc = {}): Promise<any> | null {
  if (url.includes('/verify/')) return demoVerify(url, method, body);
  if (!url.includes('/admin/')) return null;
  const d = data();
  const sosStatus = /\/admin\/sos\/([^/]+)\/status/.exec(url);
  if (sosStatus && method === 'PATCH') {
    const s = d.sos.find((x) => x._id === sosStatus[1]);
    if (s) { s.status = body.status; if (body.status === 'resolved') s.resolvedAt = new Date().toISOString(); }
    return ok({ alert: s });
  }
  const cStatus = /\/admin\/complaints\/([^/]+)\/status/.exec(url);
  if (cStatus && method === 'PATCH') {
    const c = d.complaints.find((x) => x._id === cStatus[1]);
    if (c) Object.assign(c, { status: body.status, adminNotes: body.adminNotes ?? c.adminNotes });
    return ok({ complaint: c });
  }
  if (url.includes('/admin/complaints')) {
    const want = params.status ? String(params.status).split(',') : null;
    const q = String(params.search || '').toLowerCase().replace(/\s/g, '');
    let list = d.complaints.filter((c) => (!want || want.includes(c.status)) && (!params.type || c.type === params.type));
    if (q) list = list.filter((c) => `${c.autoPlate}${c.userId.name}${c.description}`.toLowerCase().replace(/\s/g, '').includes(q));
    const limit = Number(params.limit) || 20;
    return ok({ complaints: list.slice(0, limit), pagination: { total: list.length, page: 1, limit } });
  }
  if (url.includes('/admin/sos')) return ok({ alerts: [...d.sos].sort((a, b) => (a.status === 'active' ? -1 : 0) - (b.status === 'active' ? -1 : 0)) });
  if (url.includes('/admin/users')) {
    const q = String(params.search || '').toLowerCase();
    return ok({ users: d.users.filter((u) => !q || `${u.name}${u.phone}${u.email}`.toLowerCase().includes(q)), pagination: { total: d.users.length } });
  }
  if (url.includes('/admin/rides')) {
    const s = d.sos.find((x) => x.status !== 'resolved');
    return ok({ rides: [
      { _id: 'r1', status: 'active', plate: 'MH02EN7719', sos: false, startedAt: new Date(Date.now() - 9 * 6e4).toISOString(), distanceKm: 2.4,
        user: { name: 'Kunal Desai', phone: '9821176034' }, last: { lat: 19.0662, lng: 72.8371, at: new Date().toISOString() } },
      { _id: 'r2', status: 'active', plate: 'MH03BX4410', sos: false, startedAt: new Date(Date.now() - 4 * 6e4).toISOString(), distanceKm: 1.1,
        user: { name: 'Mehak Arora', phone: '9004528713' }, last: { lat: 19.1086, lng: 72.8371, at: new Date().toISOString() } },
      ...(s ? [{ _id: 'r3', status: 'active', plate: 'MH47Z9087', sos: true, startedAt: new Date(Date.now() - 14 * 6e4).toISOString(), distanceKm: 3.8,
        user: { name: s.userId.name, phone: s.userId.phone }, last: { lat: s.location.lat, lng: s.location.lng, at: new Date().toISOString() } }] : []),
    ] });
  }
  if (url.includes('/admin/offenders')) {
    const by = new Map<string, Doc>();
    for (const c of d.complaints) {
      const o = by.get(c.autoPlate) || { plate: c.autoPlate, complaints: 0, refusals: 0, overcharging: 0, last: c.createdAt };
      o.complaints++;
      if (c.categories.includes('refusal_to_go')) o.refusals++;
      if (c.categories.includes('overcharging')) o.overcharging++;
      if (c.createdAt > o.last) o.last = c.createdAt;
      by.set(c.autoPlate, o);
    }
    const offenders = [...by.values()].filter((o) => o.complaints >= 3).sort((a, b) => b.complaints - a.complaints)
      .map((o) => ({ ...o, rating: REPEAT.includes(o.plate) ? 1.8 : 4.3, reviews: 4 }));
    return ok({ offenders });
  }
  if (url.includes('/admin/map-data')) {
    return ok({ mapPoints: [
      ...d.complaints.filter((c) => c.status !== 'cleared').map((c) => ({ id: c._id, type: c.type, lat: c.location.lat, lng: c.location.lng, verdict: c.verdict,
        status: c.status, priority: c.priority, createdAt: c.createdAt, markerType: c.type === 'fare' ? 'fare' : 'misconduct' })),
      ...d.sos.filter((s) => s.status !== 'resolved').map((s) => ({ id: s._id, type: 'sos', lat: s.location.lat, lng: s.location.lng, batteryPercent: s.batteryPercent,
        priority: s.priority, status: s.status, userName: s.userId.name, userPhone: s.userId.phone, reason: s.reason, createdAt: s.createdAt, markerType: 'sos' })),
    ] });
  }
  if (url.includes('/admin/analytics')) {
    const cs = d.complaints;
    const count = (f: (c: Doc) => boolean) => cs.filter(f).length;
    const group = (key: (c: Doc) => string | undefined) => {
      const m = new Map<string, number>();
      cs.forEach((c) => { const k = key(c); if (k) m.set(k, (m.get(k) || 0) + 1); });
      return [...m.entries()].map(([_id, n]) => ({ _id, count: n })).sort((a, b) => b.count - a.count);
    };
    const fares = cs.filter((c) => c.actualFare);
    const hours = Array(24).fill(0);
    cs.forEach((c) => { hours[Number(new Date(c.createdAt).toLocaleString('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' })) % 24]++; });
    const done = d.sos.filter((s) => s.resolvedAt);
    return ok({
      overview: {
        totalComplaints: cs.length, totalSOS: d.sos.length, pendingComplaints: count((c) => c.status === 'pending'),
        resolvedComplaints: count((c) => c.status === 'resolved' || c.status === 'cleared'),
        avgOvercharge: fares.length ? Math.round(fares.reduce((a, c) => a + c.actualFare - c.expectedFare, 0) / fares.length) : null,
        avgOverchargePct: fares.length ? Math.round((fares.reduce((a, c) => a + (c.actualFare - c.expectedFare) / c.expectedFare, 0) / fares.length) * 100) : null,
        sosMinutes: done.length ? Math.round(done.reduce((a, s) => a + (Date.parse(s.resolvedAt) - Date.parse(s.createdAt)), 0) / done.length / 6e4) : null,
      },
      typeBreakdown: group((c) => c.type),
      verdictBreakdown: group((c) => c.verdict),
      dailyTrend: group((c) => c.createdAt.slice(0, 10)).sort((a, b) => a._id.localeCompare(b._id)),
      categoryBreakdown: group((c) => c.categories[0]),
      topAreas: group((c) => c.location.address).slice(0, 6),
      hours,
    });
  }
  return null;
}

/** Demo builds only: add a new SOS / report as if a phone just sent it (for showing the live pop-ups). */
export function addDemoAlert(kind: 'sos' | 'report') {
  const d = data();
  const u = d.users[Math.floor(Math.random() * d.users.length)];
  const at = new Date().toISOString();
  if (kind === 'sos') {
    d.sos.unshift({ _id: `s${Date.now()}`, userId: { _id: u._id, name: u.name, phone: u.phone, emergencyContacts: u.emergencyContacts },
      location: { lat: 19.0544, lng: 72.8406, address: 'Bandra station (W)', accuracy: 10 }, batteryPercent: 34, reason: 'unsafe', status: 'active', priority: 'critical', createdAt: at });
  } else {
    d.complaints.unshift({ _id: `c${Date.now()}`, userId: { _id: u._id, name: u.name, phone: u.phone, email: u.email }, autoPlate: 'MH03CD5678', type: 'fare',
      categories: ['overcharging'], expectedFare: 64, actualFare: 110, difference: 46, verdict: 'likely_overcharged', status: 'pending', priority: 'high',
      location: { lat: 19.1197, lng: 72.8468, address: 'Andheri station (E)' }, description: 'Meter showed ₹110, official fare is ₹64.', createdAt: at });
  }
}
if (typeof window !== 'undefined') (window as any).__autofairDemo = { addDemoAlert };

// ── Offline signing for demo builds with no laptop server: an ECDSA key made in this browser.
// Real signing (Ed25519, key kept on the RTO server) happens in backend/routes/verify.js.
const canon = (v: any): string => Array.isArray(v) ? `[${v.map(canon).join(',')}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}` : JSON.stringify(v ?? null);
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
let demoKey: Promise<CryptoKeyPair> | null = null;
const issued = new Map<string, Doc>();

async function demoVerify(url: string, method: string, body: Doc) {
  if (method === 'POST' && url.endsWith('/verify/sign')) {
    demoKey ||= crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as Promise<CryptoKeyPair>;
    const k = await demoKey;
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canon(body.content)));
    const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k.privateKey, hash);
    const pub = await crypto.subtle.exportKey('spki', k.publicKey);
    const fp = hex(await crypto.subtle.digest('SHA-256', pub)).slice(0, 16).toUpperCase().match(/.{4}/g)!.join('-');
    const docId = `AF-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${hex(crypto.getRandomValues(new Uint8Array(3)).buffer).toUpperCase()}`;
    const d = { docId, sha256: hex(hash), signature: btoa(String.fromCharCode(...new Uint8Array(sig))), keyFingerprint: fp, signedAt: new Date().toISOString(), algorithm: 'ECDSA P-256', offline: true,
      title: body.title, kind: body.kind, rows: body.content?.rows?.length || 0, valid: true };
    issued.set(docId, d);
    return { data: { success: true, data: d } };
  }
  const id = decodeURIComponent(url.split('/verify/')[1] || '').toUpperCase();
  const d = issued.get(id);
  if (!d) return Promise.reject(Object.assign(new Error('not found'), { response: { status: 404, data: { success: false, valid: false } } }));
  return { data: { success: true, data: d } };
}
