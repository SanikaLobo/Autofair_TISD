import axios from 'axios';
import { DEMO_MODE, demoFallback } from './demoData';
import { getToken, saveToken, clearToken } from './authToken';

import { apiBase, hasServer } from './server';
import { nearestArea, searchAreas } from './areas';

// API base URL: NEXT_PUBLIC_API_URL at build time, or the server address saved in Account (lib/server.ts)
export const api = axios.create({
  baseURL: apiBase(),
  withCredentials: true, // web: send the session cookie
  headers: { 'Content-Type': 'application/json' },
  timeout: DEMO_MODE ? 8000 : 30000, // the demo app falls back to sample data quickly when the laptop is away
});

/** Point the app at another server (Account → Command center). */
export const setApiBase = (base: string) => { api.defaults.baseURL = base; };

// Mobile: send the stored token as a Bearer header (the web app has no token and relies on the cookie)
api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  // Demo app with no laptop connected: answer from the sample data at once instead of waiting for the network to fail
  if (DEMO_MODE && !hasServer()) {
    config.adapter = () => Promise.reject(Object.assign(new Error('offline'), { config, isAxiosError: true, response: undefined }));
  }
  return config;
});

export interface ApiError {
  message: string;
  status?: number;
  code?: string;
  offline?: boolean;
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const offline = !error.response;

    // Demo builds only: serve sample data when the backend is unreachable
    if (DEMO_MODE && (offline || error.response.status >= 500)) {
      const demo = demoFallback(error, String(api.defaults.baseURL));
      if (demo) return demo;
    }

    if (error.response?.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('auth:unauthorized'));
    }

    const message = offline
      ? 'Cannot reach the AutoFair server. Check your internet connection and try again.'
      : error.response?.data?.message || error.message || 'An unexpected error occurred.';

    const apiError: ApiError = { message, status: error.response?.status, code: error.response?.data?.code, offline };
    return Promise.reject(apiError);
  }
);

// Auth API
export const authApi = {
  // Every sign-in returns a token: the mobile app keeps it in secure storage
  /** Passenger sign-in with a phone OTP proof (see lib/phoneAuth.ts). New numbers get { needsName: true }. */
  phone: (data: { proof: string; name?: string; language?: string }) =>
    api.post('/auth/phone', data).then(async r => { if (r.data.data?.token) await saveToken(r.data.data.token); return r.data; }),

  /** Admin portal only */
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data).then(async r => { await saveToken(r.data.data?.token); return r.data; }),

  logout: () => api.post('/auth/logout').then(r => r.data).finally(() => clearToken()),

  getMe: () => api.get('/auth/me').then(r => r.data),
};

// Autos by number plate: profile before boarding, ratings after the ride, one-tap refusal reports
export interface PlateProfile {
  plate: string; rating: number | null; reviewCount: number; complaintCount: number; recentComplaints: number;
  refusals: number; byCategory: Record<string, number>; badge: 'good' | 'mixed' | 'avoid' | 'new';
  reviews: Array<{ _id: string; stars: number; tags: string[]; comment?: string; commentEn?: string; commentLang?: string; by: string; date: string }>;
}
export const plateApi = {
  get: (plate: string) => api.get(`/plates/${encodeURIComponent(plate)}`).then(r => r.data.data as PlateProfile),
  review: (plate: string, data: { stars: number; tags?: string[]; comment?: string; commentLang?: string; commentEn?: string }) =>
    api.post(`/plates/${encodeURIComponent(plate)}/reviews`, data).then(r => r.data),
  refusal: (data: { plate?: string; location?: { lat: number; lng: number }; note?: string }) =>
    api.post('/plates/refusal', data).then(r => r.data),
};

// Fare API
export const fareApi = {
  estimate: (data: {
    pickup: { address: string; lat?: number; lng?: number };
    dropoff: { address: string; lat?: number; lng?: number };
    distance: number;
    duration?: number;
    waitingMinutes?: number;
    departureTime?: string;
    hasToll?: boolean;
    tollAmount?: number;
  }) => api.post('/fare/estimate', data).then(r => r.data),

  verify: (data: { expectedFare: number; actualFare: number; estimateId?: string }) =>
    api.post('/fare/verify', data).then(r => r.data),

  getHistory: () => api.get('/fare/history').then(r => r.data),

  saveScan: (formData: FormData) =>
    api.post('/fare/scan', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(r => r.data),
};

// Complaint API
export const complaintApi = {
  create: (formData: FormData) =>
    api.post('/complaints', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(r => r.data),

  getMy: (params?: { page?: number; limit?: number }) =>
    api.get('/complaints/my', { params }).then(r => r.data),

  getOne: (id: string) => api.get(`/complaints/${id}`).then(r => r.data),
};

// SOS API
export const sosApi = {
  send: (data: {
    location: { lat: number; lng: number; address?: string; accuracy?: number };
    batteryPercent?: number;
    reason?: string;
    reasonText?: string;
    clientId?: string;
  }) => api.post('/sos', data).then(r => r.data),

  getMy: () => api.get('/sos/my').then(r => r.data),
};

// User API
export const userApi = {
  getProfile: () => api.get('/users/profile').then(r => r.data),

  updateProfile: (data: {
    name?: string;
    phone?: string;
    language?: string;
    emergencyContacts?: Array<{ name: string; phone: string }>;
    savedLocations?: Array<{ label: string; name?: string; address?: string; lat?: number; lng?: number }>;
  }) => api.patch('/users/profile', data).then(r => r.data),

  getRideHistory: (params?: { page?: number; limit?: number }) =>
    api.get('/users/history', { params }).then(r => r.data),

  deleteAccount: () => api.delete('/users/account').then(r => r.data),
};

export interface Offender { plate: string; complaints: number; refusals: number; overcharging: number; rating: number | null; reviews: number; last: string }

// Where and when overcharging and refusals happen (last 90 days, ~500 m cells)
export interface HeatCell { lat: number; lng: number; overcharge: number; refusal: number; sos: number; other: number; total: number }
export const insightsApi = {
  heatmap: () => api.get('/insights/heatmap').then(r => r.data.data as { cells: HeatCell[]; hours: number[] }),
};

// Admin API
export const adminApi = {
  getAnalytics: () => api.get('/admin/analytics').then(r => r.data),

  getComplaints: (params?: Record<string, any>) =>
    api.get('/admin/complaints', { params }).then(r => r.data),

  updateComplaintStatus: (id: string, data: { status: string; adminNotes?: string }) =>
    api.patch(`/admin/complaints/${id}/status`, data).then(r => r.data),

  getSOS: (params?: Record<string, any>) =>
    api.get('/admin/sos', { params }).then(r => r.data),

  updateSOSStatus: (id: string, data: { status: string }) =>
    api.patch(`/admin/sos/${id}/status`, data).then(r => r.data),

  getUsers: (params?: Record<string, any>) =>
    api.get('/admin/users', { params }).then(r => r.data),

  getRides: () => api.get('/admin/rides').then(r => r.data.data.rides as any[]),

  getOffenders: () => api.get('/admin/offenders').then(r => r.data.data.offenders as Offender[]),

  /** Downloads the offenders list as a spreadsheet (CSV) */
  downloadOffendersCsv: () =>
    api.get('/admin/offenders', { params: { format: 'csv' }, responseType: 'blob' }).then(r => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(r.data);
      a.download = `repeat-offenders_${new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata' }).slice(0, 16).replace(' ', '_').replace(':', '')}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
    }),

  getMapData: () => api.get('/admin/map-data').then(r => r.data),
};

// Maps: place search, nearby places, reverse geocoding and road route (served by the backend)
/** name = short title (bold), address = the rest; display_name = everything in one line */
export interface Place { name?: string; address?: string; display_name: string; lat: string; lon: string }
export interface RouteResult {
  distanceKm: number;
  durationMin: number | null;
  coordinates: [number, number][];
  /** astar = our shortest road route; osrm = routing service (outside our map); straight_line = estimate */
  source: 'astar' | 'osrm' | 'straight_line';
}
// Place search and routes. Normally through our backend; the standalone app (demo build, or backend
// unreachable) asks the same free services directly: Photon for places, OSRM for driving routes.
const PHOTON = 'https://photon.komoot.io';
const MUMBAI_BBOX = '72.75,18.85,73.15,19.35';
const photonName = (p: any) => {
  const parts = [p.name, p.street && `${p.street}${p.housenumber ? ' ' + p.housenumber : ''}`, p.district || p.locality, p.city].filter(Boolean);
  return [...new Set(parts)].join(', ');
};
const photonPlaces = (json: any): Place[] =>
  (json.features || []).map((f: any) => {
    const display = photonName(f.properties);
    return { name: f.properties.name || display.split(',')[0], address: display, display_name: display, lat: String(f.geometry.coordinates[1]), lon: String(f.geometry.coordinates[0]) };
  });

const direct = {
  search: async (q: string, near?: [number, number] | null) => {
    const bias = near ? `&lat=${near[0]}&lon=${near[1]}` : '';
    try {
      const r = await fetch(`${PHOTON}/api/?q=${encodeURIComponent(q)}&limit=8&bbox=${MUMBAI_BBOX}${bias}`);
      const found = photonPlaces(await r.json());
      return found.length ? found : searchAreas(q);
    } catch { return searchAreas(q); } // no internet: well-known Mumbai places still work
  },
  reverse: async (lat: number, lon: number) => {
    try {
      const r = await fetch(`${PHOTON}/reverse?lat=${lat}&lon=${lon}`);
      return { display_name: photonPlaces(await r.json())[0]?.display_name || `Near ${nearestArea(lat, lon)}, Mumbai` };
    } catch { return { display_name: `Near ${nearestArea(lat, lon)}, Mumbai` }; }
  },
  route: async (from: [number, number], to: [number, number]): Promise<RouteResult> => {
    try {
      const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${from[1]},${from[0]};${to[1]},${to[0]}?overview=full&geometries=geojson`);
      const route = (await r.json()).routes[0];
      return {
        distanceKm: Math.round(route.distance / 10) / 100,
        durationMin: Math.round(route.duration / 60),
        coordinates: route.geometry.coordinates.map((c: number[]) => [c[1], c[0]]),
        source: 'osrm',
      };
    } catch {
      // No routing service: straight line × 1.3 (typical Mumbai detour)
      const km = Math.round(haversineKm(from, to) * 1.3 * 100) / 100;
      return { distanceKm: km, durationMin: Math.round(km * 3), coordinates: [from, to], source: 'straight_line' };
    }
  },
};

const haversineKm = (a: [number, number], b: [number, number]) => {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b[0] - a[0]) / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(r(b[1] - a[1]) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

const viaBackend = <T,>(call: () => Promise<T>, fallback: () => Promise<T>) =>
  DEMO_MODE && !hasServer() ? fallback() : call().catch(fallback);

export const geoApi = {
  /** `near` ranks places close to the passenger first */
  search: (q: string, near?: [number, number] | null) =>
    viaBackend(() => api.get<Place[]>('/geo/search', { params: { q, ...(near ? { lat: near[0], lon: near[1] } : {}) } }).then(r => r.data), () => direct.search(q, near)),
  nearby: (lat: number, lon: number) =>
    viaBackend(() => api.get<Place[]>('/geo/nearby', { params: { lat, lon } }).then(r => r.data), async () => [] as Place[]),
  reverse: (lat: number, lon: number) =>
    viaBackend(() => api.get<{ display_name: string }>('/geo/reverse', { params: { lat, lon } }).then(r => r.data), () => direct.reverse(lat, lon)),
  route: (from: [number, number], to: [number, number]) =>
    viaBackend(() => api.get<{ success: boolean; data: RouteResult }>('/geo/route', {
      params: { fromLat: from[0], fromLon: from[1], toLat: to[0], toLon: to[1] },
    }).then(r => r.data.data), () => direct.route(from, to)),
};

// OCR API
export const ocrApi = {
  scanMeter: (data: { image: string }) => api.post('/ocr/scan', data).then(r => r.data),
};

export default api;
