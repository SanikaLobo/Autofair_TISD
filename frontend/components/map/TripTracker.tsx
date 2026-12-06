'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Navigation } from 'lucide-react';
import { TripTracker as Tracker } from '@/lib/geo';

/**
 * Optional GPS trip tracker. Passenger starts it at pickup and stops at drop;
 * the cumulative Haversine distance can then be used in place of the map-route distance.
 */
export default function TripTracker({ onUseDistance }: { onUseDistance: (km: number) => void }) {
  const trackerRef = useRef(new Tracker());
  const watchRef = useRef<number | null>(null);
  const [tracking, setTracking] = useState(false);
  const [km, setKm] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const stopWatch = () => {
    if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
    watchRef.current = null;
  };

  useEffect(() => stopWatch, []);

  const start = () => {
    if (!('geolocation' in navigator)) {
      setError('GPS is not available on this device.');
      return;
    }
    trackerRef.current.reset();
    setKm(0);
    setError(null);
    setTracking(true);
    watchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const accepted = trackerRef.current.add({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp,
        });
        if (accepted) setKm(trackerRef.current.totalKm);
      },
      (err) => {
        setError(err.message || 'Could not read GPS location.');
        stopWatch();
        setTracking(false);
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 }
    );
  };

  const stop = () => {
    stopWatch();
    setTracking(false);
  };

  return (
    <div className="mt-4 p-3 border-2 border-black bg-white space-y-2">
      <div className="flex items-center gap-2 font-bold">
        <Navigation className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
        <span className="min-w-0 leading-tight">Track trip with GPS <span className="text-black/60 text-sm">(optional)</span></span>
        <span className="ml-auto text-primary text-xl whitespace-nowrap tabular-nums" aria-live="polite">{km.toFixed(2)} km</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {!tracking ? (
          <button type="button" onClick={start} className="btn-primary px-2 text-sm">Start tracking</button>
        ) : (
          <button type="button" onClick={stop} className="btn-danger px-2 text-sm">Stop</button>
        )}
        <button
          type="button"
          disabled={km <= 0}
          onClick={() => onUseDistance(Math.round(km * 100) / 100)}
          className="btn-primary px-2 text-sm disabled:opacity-50"
        >
          Use GPS distance
        </button>
      </div>
      {error && <p className="text-sm font-bold text-danger">{error}</p>}
    </div>
  );
}
