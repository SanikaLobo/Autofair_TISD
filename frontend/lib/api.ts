import axios from 'axios';
import { DEMO_MODE, demoFallback } from './demoData';
import { getToken, saveToken, clearToken } from './authToken';

// Absolute API base URL, e.g. http://localhost:5001/api (web dev), http://10.0.2.2:5001/api (Android
// emulator) or https://api.example.com/api (release). Set NEXT_PUBLIC_API_URL at build time.
export const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';

export const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true, // web: send the session cookie
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
});

// Mobile: send the stored token as a Bearer header (the web app has no token and relies on the cookie)
api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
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
      const demo = demoFallback(error, API_BASE);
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

  getOffenders: () => api.get('/admin/offenders').then(r => r.data.data.offenders as Offender[]),

  /** Downloads the offenders list as a spreadsheet (CSV) */
  downloadOffendersCsv: () =>
    api.get('/admin/offenders', { params: { format: 'csv' }, responseType: 'blob' }).then(r => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(r.data);
      a.download = `repeat-offenders-${new Date().toISOString().slice(0, 10)}.csv`;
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
export const geoApi = {
  /** `near` ranks places close to the passenger first */
  search: (q: string, near?: [number, number] | null) =>
    api.get<Place[]>('/geo/search', { params: { q, ...(near ? { lat: near[0], lon: near[1] } : {}) } }).then(r => r.data),
  nearby: (lat: number, lon: number) => api.get<Place[]>('/geo/nearby', { params: { lat, lon } }).then(r => r.data),
  reverse: (lat: number, lon: number) =>
    api.get<{ display_name: string }>('/geo/reverse', { params: { lat, lon } }).then(r => r.data),
  route: (from: [number, number], to: [number, number]) =>
    api.get<{ success: boolean; data: RouteResult }>('/geo/route', {
      params: { fromLat: from[0], fromLon: from[1], toLat: to[0], toLon: to[1] },
    }).then(r => r.data.data),
};

// OCR API
export const ocrApi = {
  scanMeter: (data: { image: string }) => api.post('/ocr/scan', data).then(r => r.data),
};

export default api;
