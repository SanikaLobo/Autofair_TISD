import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { FareInput } from '@/lib/fare';

interface User {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
  role: 'user' | 'admin';
  language: string;
  emergencyContacts?: Array<{ name: string; phone: string; relationship?: string }>;
  savedLocations?: Array<{ label: string; address?: string; lat?: number; lng?: number }>;
}


interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  /** true once the startup session check (/auth/me) has finished */
  authChecked: boolean;
  setAuthChecked: (checked: boolean) => void;
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      authChecked: false,
      setAuthChecked: (authChecked) => set({ authChecked }),
      setUser: (user) => set({ user, isAuthenticated: !!user }),
      setLoading: (isLoading) => set({ isLoading }),
      logout: () => set({ user: null, isAuthenticated: false }),
    }),
    {
      name: 'autofair-auth',
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
    }
  )
);

interface FareState {
  estimatedFare: number | null;
  /** inputs of the last estimate, so it can be recomputed with the waiting time read at the end of the ride */
  fareInput: FareInput | null;
  /** waiting minutes entered on the scan page (null = use the estimate's waiting time) */
  meterWaitingMinutes: number | null;
  setFareInput: (input: FareInput) => void;
  setMeterWaitingMinutes: (minutes: number | null) => void;
  fareBreakdown: any | null;
  meterReading: number | null;
  pickupAddress: string;
  dropoffAddress: string;
  distance: number | null;
  estimateId: string | null;
  setEstimate: (fare: number, breakdown: any, estimateId?: string) => void;
  setMeterReading: (reading: number) => void;
  setRoute: (pickup: string, dropoff: string, distance: number) => void;
  clearFareState: () => void;
  /** plate of the auto the passenger is in (scanned or typed before the ride), for rating and reports */
  ridePlate: string;
  setRidePlate: (plate: string) => void;
}

export const useFareStore = create<FareState>((set) => ({
  estimatedFare: null,
  fareInput: null,
  meterWaitingMinutes: null,
  setFareInput: (fareInput) => set({ fareInput }),
  setMeterWaitingMinutes: (meterWaitingMinutes) => set({ meterWaitingMinutes }),
  fareBreakdown: null,
  meterReading: null,
  pickupAddress: '',
  dropoffAddress: '',
  distance: null,
  estimateId: null,
  setEstimate: (fare, breakdown, estimateId) =>
    set({ estimatedFare: fare, fareBreakdown: breakdown, estimateId: estimateId || null }),
  setMeterReading: (reading) => set({ meterReading: reading }),
  setRoute: (pickup, dropoff, distance) =>
    set({ pickupAddress: pickup, dropoffAddress: dropoff, distance }),
  ridePlate: '',
  setRidePlate: (ridePlate) => set({ ridePlate }),
  clearFareState: () =>
    set({
      estimatedFare: null,
      fareBreakdown: null,
      meterReading: null,
      estimateId: null,
      fareInput: null,
      meterWaitingMinutes: null,
    }),
}));

// The trip being planned on the home map (pickup, destination, route, waiting minutes)
export interface PlanPlace { name: string; pos: [number, number] }
interface PlanState {
  pickup: PlanPlace | null;
  drop: PlanPlace | null;
  route: { coords: [number, number][]; km: number; min: number | null; source: string } | null;
  waiting: number;
  set: (p: Partial<Omit<PlanState, 'set' | 'reset'>>) => void;
  reset: () => void;
}
export const usePlan = create<PlanState>((set) => ({
  pickup: null, drop: null, route: null, waiting: 0,
  set: (p) => set(p),
  reset: () => set({ drop: null, route: null, waiting: 0 }),
}));

export interface ActiveRide { id: string; shareUrl: string; plate?: string; startedAt: string }

interface RideState {
  trip: ActiveRide | null;
  setTrip: (trip: ActiveRide | null) => void;
  /** shake 3× / power button 5× sends SOS during a ride */
  gestures: boolean;
  setGestures: (on: boolean) => void;
}

// Kept across restarts, so the app still knows a ride is on after Android closes it in the background
export const useRideStore = create<RideState>()(
  persist(
    (set) => ({
      trip: null,
      setTrip: (trip) => set({ trip }),
      gestures: true,
      setGestures: (gestures) => set({ gestures }),
    }),
    { name: 'autofair-ride' }
  )
);

interface SOSState {
  isSending: boolean;
  lastSentAt: Date | null;
  setSending: (sending: boolean) => void;
  setLastSent: (date: Date) => void;
}

export const useSOSStore = create<SOSState>((set) => ({
  isSending: false,
  lastSentAt: null,
  setSending: (isSending) => set({ isSending }),
  setLastSent: (date) => set({ lastSentAt: date }),
}));

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
}

interface UIState {
  toasts: ToastMessage[];
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  removeToast: (id: string) => void;
}

export const useUIStore = create<UIState>((set) => ({
  toasts: [],
  addToast: (toast) =>
    set((state) => ({
      toasts: [
        ...state.toasts,
        { ...toast, id: Math.random().toString(36).substring(2, 9) },
      ],
    })),
  removeToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));
