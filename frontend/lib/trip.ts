// The ride the passenger is on, and its live link for family (backend: /api/trips, page: /t/<token>).
import { api } from './api';

export interface Trip { _id: string; status: 'active' | 'ended'; plate?: string; startedBy: string; sos: boolean; createdAt: string; shareUrl: string }

export const tripApi = {
  start: (data: { plate?: string; startedBy?: 'manual' | 'plate' | 'detected' | 'sos'; sos?: boolean }) =>
    api.post('/trips', data).then((r) => r.data.data.trip as Trip),
  active: () => api.get('/trips/active').then((r) => r.data.data.trip as Trip | null),
  points: (id: string, points: Array<{ lat: number; lng: number; t: number }>) =>
    api.post(`/trips/${id}/points`, { points }).then((r) => r.data.data as { distanceKm: number }),
  end: (id: string) => api.post(`/trips/${id}/end`).then((r) => r.data.data.trip as Trip | null),
};
