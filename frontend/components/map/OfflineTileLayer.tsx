'use client';

// Leaflet tiles that come from the offline cache first (lib/offlineTiles.ts), then the network.
import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import { TILE_URL, cachedTile } from '@/lib/offlineTiles';

const CachedLayer = L.TileLayer.extend({
  createTile(coords: L.Coords, done: L.DoneCallback) {
    const img = document.createElement('img');
    img.alt = '';
    img.onload = () => { done(undefined, img); URL.revokeObjectURL(img.src); };
    img.onerror = () => done(new Error('tile'), img);
    cachedTile((this as any).getTileUrl(coords)).then((src) => { img.src = src; });
    return img;
  },
});

export function OfflineTileLayer() {
  const map = useMap();
  useEffect(() => {
    const layer = new (CachedLayer as any)(TILE_URL, { attribution: '&copy; OpenStreetMap', maxZoom: 19 });
    layer.addTo(map);
    return () => { layer.remove(); };
  }, [map]);
  return null;
}
