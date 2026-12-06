'use client';

import React, { useEffect, useState, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix Leaflet default icon paths in Next.js
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const customPickupIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-green.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const customDropoffIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

interface FareMapProps {
  onRouteCalculated: (distanceKm: number, pickupAddr: string, dropoffAddr: string) => void;
}

// Component to handle map centering
function MapUpdater({ center, zoom }: { center: [number, number], zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
}

export default function FareMap({ onRouteCalculated }: FareMapProps) {
  const [pickup, setPickup] = useState<[number, number] | null>(null);
  const [dropoff, setDropoff] = useState<[number, number] | null>(null);
  const [routeLine, setRouteLine] = useState<[number, number][]>([]);
  
  const [pickupText, setPickupText] = useState('');
  const [dropoffText, setDropoffText] = useState('');
  
  const [pickupSuggestions, setPickupSuggestions] = useState<any[]>([]);
  const [dropoffSuggestions, setDropoffSuggestions] = useState<any[]>([]);

  const [mapCenter, setMapCenter] = useState<[number, number]>([19.0760, 72.8777]); // Default Mumbai
  const [mapZoom, setMapZoom] = useState(12);
  
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isReverseGeocodingRef = useRef(false);

  // Initialize: Get user location
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(async (pos) => {
        const { latitude, longitude } = pos.coords;
        setPickup([latitude, longitude]);
        setMapCenter([latitude, longitude]);
        setMapZoom(14);
        
        // Reverse geocode via internal Next.js proxy (no port/CORS issues)
        if (isReverseGeocodingRef.current) return;
        isReverseGeocodingRef.current = true;

        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 8000);
          
          const res = await fetch(`/api/geo/reverse?lat=${latitude}&lon=${longitude}`, { signal: controller.signal });
          clearTimeout(timeoutId);
          
          if (!res.ok) throw new Error('Failed to fetch reverse geocode');
          const data = await res.json();
          const addr = data.display_name?.split(',')[0] || data.name || 'Current Location';
          setPickupText(addr);
        } catch (e) {
          console.warn('Reverse geocode failed, using "Current Location"', e);
          setPickupText('Current Location');
        } finally {
          isReverseGeocodingRef.current = false;
        }
      });
    }
  }, []);

  // Handle Autocomplete
  const searchAddress = async (query: string, isPickup: boolean) => {
    if (isPickup) setPickupText(query);
    else setDropoffText(query);

    if (query.length < 3) {
      if (isPickup) setPickupSuggestions([]);
      else setDropoffSuggestions([]);
      return;
    }

    // Debounce search
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        // Use internal Next.js proxy to avoid port/CORS issues
        const res = await fetch(`/api/geo/search?q=${encodeURIComponent(query)}`);
        const data = await res.json();
        if (isPickup) setPickupSuggestions(data);
        else setDropoffSuggestions(data);
      } catch (e) {
        console.error('Search failed', e);
      }
    }, 500); // 500ms debounce
  };

  const selectAddress = (item: any, isPickup: boolean) => {
    const lat = parseFloat(item.lat);
    const lon = parseFloat(item.lon);
    
    if (isPickup) {
      setPickup([lat, lon]);
      setPickupText(item.display_name);
      setPickupSuggestions([]);
      setMapCenter([lat, lon]);
    } else {
      setDropoff([lat, lon]);
      setDropoffText(item.display_name);
      setDropoffSuggestions([]);
    }
  };

  // Calculate Route whenever pickup or dropoff changes
  useEffect(() => {
    if (!pickup || !dropoff) return;

    const fetchRoute = async () => {
      try {
        // OSRM expects lng,lat
        const url = `https://router.project-osrm.org/route/v1/driving/${pickup[1]},${pickup[0]};${dropoff[1]},${dropoff[0]}?overview=full&geometries=geojson`;
        const res = await fetch(url);
        const data = await res.json();

        if (data.routes && data.routes.length > 0) {
          const route = data.routes[0];
          // OSRM returns GeoJSON line string (lng, lat)
          const coords = route.geometry.coordinates.map((c: [number, number]) => [c[1], c[0]] as [number, number]);
          setRouteLine(coords);
          
          const distanceKm = route.distance / 1000;
          onRouteCalculated(distanceKm, pickupText, dropoffText);

          // Adjust map to fit bounds
          const bounds = L.latLngBounds([pickup, dropoff]);
          setMapCenter([bounds.getCenter().lat, bounds.getCenter().lng]);
          setMapZoom(13); // approximation
        }
      } catch (e) {
        console.error('OSRM fetch failed', e);
      }
    };

    fetchRoute();
  }, [pickup, dropoff]); // Only re-run when coords change, not text

  return (
    <div className="space-y-4">
      <div className="space-y-4">
        {/* Pickup Search */}
        <div className={`relative ${pickupSuggestions.length > 0 ? 'z-[1002]' : 'z-10'}`}>
          <label className="section-label">Pickup Location</label>
          <input
            type="text"
            value={pickupText}
            onChange={(e) => searchAddress(e.target.value, true)}
            placeholder="Search pickup (e.g. Bandra Station)"
            className="input-neo border-success focus:shadow-[4px_4px_0px_0px_#22C55E]"
          />
          {pickupSuggestions.length > 0 && (
            <ul className="absolute z-[1001] w-full bg-white border-[3px] border-black mt-1 max-h-60 overflow-y-auto shadow-[4px_4px_0px_0px_#000]">
              {pickupSuggestions.map((s, i) => (
                <li 
                  key={i} 
                  className="p-3 border-b-[2px] border-black cursor-pointer hover:bg-primary transition-colors text-sm font-bold"
                  onClick={() => selectAddress(s, true)}
                >
                  {s.display_name}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Dropoff Search */}
        <div className={`relative ${dropoffSuggestions.length > 0 ? 'z-[1002]' : 'z-0'}`}>
          <label className="section-label">Dropoff Location</label>
          <input
            type="text"
            value={dropoffText}
            onChange={(e) => searchAddress(e.target.value, false)}
            placeholder="Search destination (e.g. Andheri East)"
            className="input-neo border-danger focus:shadow-[4px_4px_0px_0px_#EF4444]"
          />
          {dropoffSuggestions.length > 0 && (
            <ul className="absolute z-[1001] w-full bg-white border-[3px] border-black mt-1 max-h-60 overflow-y-auto shadow-[4px_4px_0px_0px_#000]">
              {dropoffSuggestions.map((s, i) => (
                <li 
                  key={i} 
                  className="p-3 border-b-[2px] border-black cursor-pointer hover:bg-primary transition-colors text-sm font-bold"
                  onClick={() => selectAddress(s, false)}
                >
                  {s.display_name}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="h-64 md:h-80 w-full border-[3px] border-black shadow-neo-lg rounded-md overflow-hidden relative z-0">
        <MapContainer center={mapCenter} zoom={mapZoom} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution='&copy; <a href="https://osm.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapUpdater center={mapCenter} zoom={mapZoom} />
          
          {pickup && (
            <Marker position={pickup} icon={customPickupIcon}>
              <Popup>Pickup</Popup>
            </Marker>
          )}
          
          {dropoff && (
            <Marker position={dropoff} icon={customDropoffIcon}>
              <Popup>Dropoff</Popup>
            </Marker>
          )}

          {routeLine.length > 0 && (
            <Polyline positions={routeLine} color="#3B82F6" weight={5} opacity={0.8} />
          )}
        </MapContainer>
      </div>
    </div>
  );
}
