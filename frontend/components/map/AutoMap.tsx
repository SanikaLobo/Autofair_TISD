'use client';

// The app's map. Leaflet with calm grey tiles (no API key): plain images, so it loads fast and smoothly on any
// phone (no 3D graphics needed), and the black-and-yellow route, the auto and the hotspots stand out on it.
import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { LatLon } from '@/lib/location';
import type { HeatCell } from '@/lib/api';


// Map tiles without any key: OpenStreetMap first; if its tiles fail on this network/phone, Esri's light grey map.
export function addBaseTiles(m: L.Map) {
  const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: 'map-tiles', attribution: '© OpenStreetMap' });
  let failures = 0;
  osm.on('tileerror', () => {
    if (++failures !== 4) return;
    m.removeLayer(osm);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'Esri, OpenStreetMap' }).addTo(m);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16 }).addTo(m);
  });
  osm.addTo(m);
}

const MUMBAI: LatLon = [19.076, 72.8777];

// Top-down auto-rickshaw: black body, yellow roof. It marks where you are.
const meIcon = L.divIcon({
  className: 'af-pin', iconSize: [30, 42], iconAnchor: [15, 21],
  html: `<svg width="30" height="42" viewBox="0 0 30 42" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))">
<rect x="3" y="6" width="24" height="33" rx="10" fill="#000"/><rect x="6" y="14" width="18" height="20" rx="6" fill="#FFC800"/>
<rect x="9" y="2" width="12" height="9" rx="4" fill="#000"/><circle cx="15" cy="7" r="2" fill="#FFC800"/></svg>`,
});
const dotIcon = L.divIcon({ className: 'af-pin', iconSize: [18, 18], iconAnchor: [9, 9],
  html: '<div style="width:18px;height:18px;border-radius:50%;background:#000;border:4px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>' });
const squareIcon = L.divIcon({ className: 'af-pin', iconSize: [20, 20], iconAnchor: [10, 10],
  html: '<div style="width:20px;height:20px;background:#000;border:4px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>' });

export interface AutoMapProps {
  me?: LatLon | null;
  pickup?: LatLon | null;
  drop?: LatLon | null;
  route?: LatLon[] | null;
  heat?: HeatCell[] | null;
  /** Text shown when a hotspot is tapped */
  describeHeat?: (c: HeatCell) => string;
  /** pixels of map hidden under the bottom sheet, so fitted routes stay visible */
  bottomInset?: number;
  className?: string;
}

export default function AutoMap({ me, pickup, drop, route, heat, describeHeat, bottomInset = 320, className = '' }: AutoMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layers = useRef<{ me?: L.Marker; pickup?: L.Marker; drop?: L.Marker; route?: L.Polyline; casing?: L.Polyline; heat?: L.LayerGroup }>({});

  useEffect(() => {
    if (!box.current) return;
    const m = L.map(box.current, { zoomControl: false, attributionControl: true, center: MUMBAI, zoom: 12, zoomSnap: 0.5, preferCanvas: true });
    addBaseTiles(m);
    m.attributionControl.setPrefix(false);
    map.current = m;
    return () => { m.remove(); map.current = null; layers.current = {}; };
  }, []);

  const place = (key: 'me' | 'pickup' | 'drop', pos: LatLon | null | undefined, icon: L.DivIcon) => {
    const m = map.current;
    if (!m) return;
    const l = layers.current[key];
    if (!pos) { l?.remove(); delete layers.current[key]; return; }
    if (l) l.setLatLng(pos);
    else layers.current[key] = L.marker(pos, { icon, interactive: false, keyboard: false }).addTo(m);
  };

  useEffect(() => place('me', me, meIcon), [me?.[0], me?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => place('pickup', pickup && (!me || pickup[0] !== me[0] || pickup[1] !== me[1]) ? pickup : null, dotIcon), [pickup?.[0], pickup?.[1], me?.[0], me?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => place('drop', drop, squareIcon), [drop?.[0], drop?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  // Route line (black casing, yellow centre) and camera
  const routeKey = JSON.stringify(route || []);
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    layers.current.casing?.remove();
    layers.current.route?.remove();
    const pts = route && route.length > 1 ? route : null;
    if (pts) {
      layers.current.casing = L.polyline(pts, { color: '#000', weight: 8, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(m);
      layers.current.route = L.polyline(pts, { color: '#FFC800', weight: 3.5, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(m);
    }
    const fit = pts || ([pickup || me, drop].filter(Boolean) as LatLon[]);
    if (fit.length >= 2) {
      m.flyToBounds(L.latLngBounds(fit), { paddingTopLeft: [40, 90], paddingBottomRight: [40, bottomInset + 30], maxZoom: 16, duration: 0.6 });
    } else if (me) {
      const target = m.project(me, 15).add([0, bottomInset / 2 - 40]);
      m.flyTo(m.unproject(target, 15), 15, { duration: 0.6 });
    }
  }, [routeKey, drop?.[0], drop?.[1], me?.[0], me?.[1], bottomInset]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hotspots: soft red circles, bigger where more passengers reported problems
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    layers.current.heat?.remove();
    delete layers.current.heat;
    if (!heat?.length) return;
    const max = Math.max(1, ...heat.map((c) => c.total));
    layers.current.heat = L.layerGroup(heat.map((c) => {
      const k = c.total / max;
      const circle = L.circle([c.lat, c.lng], { radius: 250 + 650 * Math.sqrt(k), stroke: false, fillColor: k > 0.6 ? '#E8361E' : k > 0.3 ? '#F97316' : '#FFC800', fillOpacity: 0.45, interactive: !!describeHeat });
      if (describeHeat) circle.bindPopup(describeHeat(c), { className: 'af-popup', closeButton: false, offset: [0, -4] });
      return circle;
    })).addTo(m);
    m.flyTo(MUMBAI, 11.5, { duration: 0.6 });
  }, [heat]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={box} className={`absolute inset-0 z-0 isolate ${className}`} />;
}
