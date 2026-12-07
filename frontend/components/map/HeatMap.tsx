'use client';

// Circles over Mumbai: bigger and redder where more passengers reported problems.
import React from 'react';
import { MapContainer, TileLayer, CircleMarker, Tooltip } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import type { HeatCell } from '@/lib/api';

const colour = (share: number) => (share > 0.66 ? '#E5484D' : share > 0.33 ? '#E0703A' : '#F5C952');

export default function HeatMap({ cells, labels }: { cells: HeatCell[]; labels: { overcharge: string; refusal: string; sos: string } }) {
  const max = Math.max(1, ...cells.map((c) => c.total));
  return (
    <MapContainer center={[19.07, 72.87]} zoom={11} className="h-[360px] w-full rounded-3xl z-0" scrollWheelZoom={false}>
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="© OpenStreetMap" />
      {cells.map((c) => (
        <CircleMarker key={`${c.lat},${c.lng}`} center={[c.lat, c.lng]} radius={6 + 18 * Math.sqrt(c.total / max)}
          pathOptions={{ color: colour(c.total / max), fillColor: colour(c.total / max), fillOpacity: 0.55, weight: 1 }}>
          <Tooltip>{labels.overcharge}: {c.overcharge} · {labels.refusal}: {c.refusal} · {labels.sos}: {c.sos}</Tooltip>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
