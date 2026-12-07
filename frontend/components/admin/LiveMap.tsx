'use client';

// Command center live map: SOS alerts (red, with battery), rides going on now (the auto, last position)
// and recent reports (orange). Refreshes every 5 s; new SOS alerts also refresh it at once (admin layout).
import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { useQuery } from '@tanstack/react-query';
import { adminApi } from '@/lib/api';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const sosIcon = (battery?: number) => L.divIcon({ className: 'af-pin', iconSize: [44, 44], iconAnchor: [22, 22],
  html: `<div style="position:relative;width:44px;height:44px"><span style="position:absolute;inset:0;border-radius:50%;background:rgba(232,54,30,.35);animation:afpulse 1.2s ease-out infinite"></span>
  <span style="position:absolute;inset:10px;border-radius:50%;background:#E8361E;border:3px solid #fff;color:#fff;font:700 9px system-ui;display:flex;align-items:center;justify-content:center">${battery != null ? battery + '%' : 'SOS'}</span></div>` });
const rideIcon = L.divIcon({ className: 'af-pin', iconSize: [26, 36], iconAnchor: [13, 18],
  html: '<svg width="26" height="36" viewBox="0 0 30 42"><rect x="3" y="6" width="24" height="33" rx="10" fill="#000"/><rect x="6" y="14" width="18" height="20" rx="6" fill="#FFC800"/></svg>' });
const reportIcon = L.divIcon({ className: 'af-pin', iconSize: [16, 16], iconAnchor: [8, 8],
  html: '<div style="width:16px;height:16px;border-radius:50%;background:#F97316;border:3px solid #fff"></div>' });

export function LiveMap() {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const fitted = useRef(false);

  const points = useQuery({ queryKey: ['admin-map'], queryFn: () => adminApi.getMapData(), refetchInterval: 5000 });
  const rides = useQuery({ queryKey: ['admin-rides'], queryFn: adminApi.getRides, refetchInterval: 5000 });

  useEffect(() => {
    if (!box.current) return;
    const m = L.map(box.current, { center: [19.076, 72.8777], zoom: 11.5, zoomSnap: 0.5 });
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { subdomains: 'abcd', maxZoom: 19, attribution: '© OpenStreetMap © CARTO' }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => { m.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const g = layer.current;
    if (!g || !map.current) return;
    g.clearLayers();
    const all: L.LatLng[] = [];
    for (const p of points.data?.data?.mapPoints || []) {
      if (p.lat == null || p.lng == null) continue;
      const ll = L.latLng(p.lat, p.lng);
      all.push(ll);
      const sos = p.markerType === 'sos';
      L.marker(ll, { icon: sos ? sosIcon(p.batteryPercent) : reportIcon, zIndexOffset: sos ? 1000 : 0 })
        .bindPopup(sos
          ? `<b>SOS</b> · ${esc(p.userName)}<br>${esc(p.userPhone)}<br>Battery ${esc(p.batteryPercent ?? '?')}% · ${esc(p.reason || '')}`
          : `<b>${esc(p.type === 'fare' ? 'Fare report' : 'Misconduct')}</b> · ${esc(p.status)}`)
        .addTo(g);
    }
    for (const r of rides.data || []) {
      if (!r.last) continue;
      const ll = L.latLng(r.last.lat, r.last.lng);
      all.push(ll);
      L.marker(ll, { icon: rideIcon }).bindPopup(`<b>${esc(r.plate || 'Ride')}</b> · ${esc(r.user?.name)}<br>${esc(r.distanceKm)} km · ${esc(r.status)}`).addTo(g);
    }
    if (!fitted.current && all.length) { map.current.fitBounds(L.latLngBounds(all), { padding: [40, 40], maxZoom: 15 }); fitted.current = true; }
  }, [points.data, rides.data]);

  const active = (rides.data || []).filter((r) => r.status === 'active');
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4">
        <h2 className="text-xl">Live map</h2>
        <p className="text-sm text-muted-foreground">{active.length} ride{active.length === 1 ? '' : 's'} now · updates every 5 s</p>
      </div>
      <div ref={box} className="h-[420px] w-full relative z-0 isolate" />
    </section>
  );
}
