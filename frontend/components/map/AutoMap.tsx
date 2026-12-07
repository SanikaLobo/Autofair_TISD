'use client';

// The app's map: MapLibre vector map (smooth zoom, rotate and tilt) in a light grey style,
// so the route, the auto and the hotspots stand out. Map files are cached (lib/offlineTiles.ts).
import React, { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource, Map as MLMap } from 'maplibre-gl';
import { loadStyle, cachedFetch, fromCached } from '@/lib/offlineTiles';
import type { LatLon } from '@/lib/location';
import type { HeatCell } from '@/lib/api';

let protocolAdded = false;
const addCacheProtocol = () => {
  if (protocolAdded) return;
  protocolAdded = true;
  maplibregl.addProtocol('cached', async (params, abort) => {
    const res = await cachedFetch(fromCached(params.url), abort.signal);
    if (!res.ok) throw new Error(`${res.status}`);
    return { data: params.type === 'json' ? await res.json() : await res.arrayBuffer() };
  });
};

const MUMBAI: [number, number] = [72.8777, 19.076];
const ll = (p: LatLon): [number, number] => [p[1], p[0]];

// Top-down auto-rickshaw: black body, yellow roof. It marks where you are.
const AUTO_SVG = `<svg width="30" height="42" viewBox="0 0 30 42" xmlns="http://www.w3.org/2000/svg">
<rect x="3" y="6" width="24" height="33" rx="10" fill="#000"/><rect x="6" y="14" width="18" height="20" rx="6" fill="#FFC800"/>
<rect x="9" y="2" width="12" height="9" rx="4" fill="#000"/><circle cx="15" cy="7" r="2" fill="#FFC800"/></svg>`;

const el = (html: string) => {
  const d = document.createElement('div');
  d.innerHTML = html;
  return d;
};

export interface AutoMapProps {
  me?: LatLon | null;
  pickup?: LatLon | null;
  drop?: LatLon | null;
  route?: LatLon[] | null;
  heat?: HeatCell[] | null;
  onPick?: (p: LatLon) => void;
  /** pixels of map hidden under the bottom sheet, so fitted routes stay visible */
  bottomInset?: number;
  className?: string;
}

export default function AutoMap({ me, pickup, drop, route, heat, onPick, bottomInset = 320, className = '' }: AutoMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const ready = useRef(false);
  const markers = useRef<Record<string, maplibregl.Marker>>({});
  const pickRef = useRef(onPick);
  useEffect(() => { pickRef.current = onPick; }, [onPick]);

  // Create once
  useEffect(() => {
    if (!box.current) return;
    addCacheProtocol();
    let cancelled = false;
    loadStyle().then((style) => {
      if (cancelled || !box.current) return;
      const m = new maplibregl.Map({
        container: box.current,
        style,
        center: MUMBAI,
        zoom: 11.5,
        attributionControl: { compact: true },
        dragRotate: true,
        pitchWithRotate: true,
      });
      map.current = m;
      m.on('click', (e) => pickRef.current?.([e.lngLat.lat, e.lngLat.lng]));
      m.on('load', () => {
        m.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        m.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#000', 'line-width': 8 } });
        m.addLayer({ id: 'route-line', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#FFC800', 'line-width': 3.5 } });
        m.addSource('heat', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        m.addLayer({
          id: 'heat', type: 'heatmap', source: 'heat', maxzoom: 16,
          paint: {
            'heatmap-weight': ['get', 'w'],
            'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 10, 25, 15, 60],
            'heatmap-intensity': 1.2,
            'heatmap-opacity': 0.75,
            'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(255,200,0,0)', 0.3, '#FFC800', 0.6, '#F97316', 1, '#E8361E'],
          },
        });
        ready.current = true;
      });
    }).catch(() => {});
    return () => { cancelled = true; map.current?.remove(); map.current = null; ready.current = false; };
  }, []);

  // Runs fn now if the map is ready, or as soon as it is
  const whenReady = (fn: (m: MLMap) => void) => {
    const m = map.current;
    if (m && ready.current) fn(m);
    else {
      const t = window.setInterval(() => {
        if (map.current && ready.current) { window.clearInterval(t); fn(map.current); }
      }, 150);
      return () => window.clearInterval(t);
    }
  };

  const setMarker = (key: string, pos: LatLon | null | undefined, html: string, anchor: maplibregl.PositionAnchor = 'center') =>
    whenReady((m) => {
      const existing = markers.current[key];
      if (!pos) { existing?.remove(); delete markers.current[key]; return; }
      if (existing) existing.setLngLat(ll(pos));
      else markers.current[key] = new maplibregl.Marker({ element: el(html), anchor }).setLngLat(ll(pos)).addTo(m);
    });

  useEffect(() => setMarker('me', me, AUTO_SVG), [me?.[0], me?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setMarker('pickup', pickup && (!me || pickup[0] !== me[0] || pickup[1] !== me[1]) ? pickup : null,
    '<div style="width:16px;height:16px;border-radius:50%;background:#000;border:4px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>'),
  [pickup?.[0], pickup?.[1], me?.[0], me?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setMarker('drop', drop,
    '<div style="width:18px;height:18px;background:#000;border:4px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>'),
  [drop?.[0], drop?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  // Route line, and fit the camera to it
  useEffect(() => whenReady((m) => {
    const coords = (route || []).map(ll);
    (m.getSource('route') as GeoJSONSource).setData({
      type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords },
    });
    const pts = coords.length ? coords : [pickup, drop].filter(Boolean).map((p) => ll(p as LatLon));
    if (pts.length >= 2) {
      const b = pts.reduce((bb, p) => bb.extend(p), new maplibregl.LngLatBounds(pts[0], pts[0]));
      m.fitBounds(b, { padding: { top: 90, bottom: bottomInset + 30, left: 40, right: 40 }, duration: 900, maxZoom: 15.5 });
    } else if (me) {
      m.easeTo({ center: ll(me), zoom: 14.5, duration: 900, padding: { top: 0, bottom: bottomInset, left: 0, right: 0 } });
    }
  }), [JSON.stringify(route), drop?.[0], drop?.[1], me?.[0], me?.[1], bottomInset]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hotspots
  useEffect(() => whenReady((m) => {
    (m.getSource('heat') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: (heat || []).map((c) => ({ type: 'Feature', properties: { w: c.total / Math.max(1, ...heat!.map((h) => h.total)) }, geometry: { type: 'Point', coordinates: [c.lng, c.lat] } })),
    });
    if (heat?.length) m.easeTo({ zoom: 11, center: MUMBAI, duration: 800 });
  }), [heat]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={box} className={`absolute inset-0 bg-[#E9E9E6] ${className}`} />;
}
