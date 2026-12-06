'use client';

import React, { useEffect, useState, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, CircleMarker, useMap } from 'react-leaflet';
import L from 'leaflet';
import { ArrowUpDown } from 'lucide-react';
import { geoApi, type Place, type RouteResult } from '@/lib/api';
import { distanceKm, lastKnownFix, locate, rememberPlace, type LatLon } from '@/lib/location';
import { PlaceInput } from './PlaceInput';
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
  /** approximate = the routing service was down and the distance is a straight-line estimate */
  onRouteCalculated: (distanceKm: number, pickupAddr: string, dropoffAddr: string, approximate: boolean) => void;
}

// Moves the map to show the whole route, or one point
function MapUpdater({ points }: { points: LatLon[] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 15);
    else if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [30, 30] });
  }, [JSON.stringify(points), map]);
  return null;
}

const ROUTE_NOTE: Record<RouteResult['source'], string> = {
  astar: 'Shortest road route (A* search on the Mumbai road map)',
  osrm: 'Road route from the routing service (outside our Mumbai map)',
  straight_line: 'Approximate: straight line × 1.3 (routing unavailable)',
};

export default function FareMap({ onRouteCalculated }: FareMapProps) {
  const [pickup, setPickup] = useState<LatLon | null>(null);
  const [dropoff, setDropoff] = useState<LatLon | null>(null);
  const [pickupText, setPickupText] = useState('');
  const [dropoffText, setDropoffText] = useState('');
  const [route, setRoute] = useState<RouteResult | null>(null);
  // Latest place names for the route callback (the address can arrive after the route)
  const names = useRef({ pickup: '', dropoff: '' });
  useEffect(() => {
    names.current = { pickup: pickupText, dropoff: dropoffText };
  }, [pickupText, dropoffText]);

  // The device's position, and whether the pickup should keep following it
  const [me, setMe] = useState<LatLon | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const pickupFollowsMe = useRef(true);
  const namedAt = useRef<LatLon | null>(null);
  const stopLocating = useRef<() => void>(() => {});

  // Pickup = "you are here": named after the nearest address (only renamed after moving > 50 m)
  const setPickupToMe = async (position: LatLon) => {
    setPickup(position);
    if (namedAt.current && distanceKm(namedAt.current, position) < 0.05) return;
    namedAt.current = position;
    setPickupText('Current location');
    try {
      const { display_name } = await geoApi.reverse(position[0], position[1]);
      if (pickupFollowsMe.current) setPickupText(display_name || 'Current location');
    } catch {}
  };

  const startLocating = () => {
    stopLocating.current();
    setLocating(true);
    setLocationError(null);
    stopLocating.current = locate(
      ({ position }) => {
        setLocating(false);
        setMe(position);
        if (pickupFollowsMe.current) setPickupToMe(position);
      },
      (code) => {
        setLocating(false);
        setLocationError(code === 1
          ? 'Location permission is off. Allow it in settings, or type your pickup.'
          : 'Could not find your location. Type your pickup instead.');
      },
    );
  };

  // On open: show the last known position at once, then get a fresh fix
  useEffect(() => {
    const last = lastKnownFix();
    if (last) {
      setMe(last.position);
      setPickupToMe(last.position);
    }
    startLocating();
    return () => stopLocating.current();
  }, []);

  const useCurrentLocation = () => {
    pickupFollowsMe.current = true;
    namedAt.current = null;
    if (me) setPickupToMe(me);
    startLocating();
  };

  const choosePickup = (place: Place) => {
    pickupFollowsMe.current = false;
    setPickup([parseFloat(place.lat), parseFloat(place.lon)]);
    setPickupText(place.display_name);
    setLocationError(null); // a typed pickup is all we needed the location for
    rememberPlace(place);
  };

  const chooseDropoff = (place: Place) => {
    setDropoff([parseFloat(place.lat), parseFloat(place.lon)]);
    setDropoffText(place.display_name);
    rememberPlace(place);
  };

  const swap = () => {
    pickupFollowsMe.current = false;
    setPickup(dropoff);
    setDropoff(pickup);
    setPickupText(dropoffText);
    setDropoffText(pickupText);
  };

  // Road route whenever both points are set
  useEffect(() => {
    if (!pickup || !dropoff) {
      setRoute(null);
      return;
    }
    let current = true;
    geoApi.route(pickup, dropoff)
      .then((r) => {
        if (!current) return; // a newer pickup/drop replaced this one
        setRoute(r);
        onRouteCalculated(r.distanceKm, names.current.pickup, names.current.dropoff, r.source === 'straight_line');
      })
      .catch((e) => console.error('Route lookup failed', e));
    return () => { current = false; };
  }, [pickup?.[0], pickup?.[1], dropoff?.[0], dropoff?.[1]]); // only when the points move, not the text

  const mapPoints: LatLon[] = route ? route.coordinates : [pickup, dropoff].filter(Boolean) as LatLon[];

  return (
    <div className="space-y-4">
      <div className="relative space-y-4">
        <PlaceInput
          label="Pickup Location"
          placeholder="Search pickup (e.g. Bandra Station)"
          tone="pickup"
          text={pickupText}
          onTextChange={(t) => { pickupFollowsMe.current = false; setPickupText(t); }}
          onSelect={choosePickup}
          near={me}
          onUseCurrentLocation={useCurrentLocation}
          locating={locating}
        />
        <PlaceInput
          label="Dropoff Location"
          placeholder="Search destination (e.g. Andheri East)"
          tone="dropoff"
          text={dropoffText}
          onTextChange={setDropoffText}
          onSelect={chooseDropoff}
          near={me || pickup}
        />
        {(pickup || dropoff) && (
          <button
            type="button"
            onClick={swap}
            aria-label="Swap pickup and dropoff"
            className="absolute right-3 top-[5.55rem] z-20 w-10 h-10 flex items-center justify-center bg-ink text-white rounded-full shadow-lift"
          >
            <ArrowUpDown className="w-4 h-4" />
          </button>
        )}
      </div>
      {locationError && <p className="text-xs text-danger">{locationError}</p>}

      <div className="h-64 md:h-80 w-full rounded-3xl overflow-hidden relative z-0">
        {/* On touch screens one finger scrolls the page, not the map; zoom with the +/− buttons or two fingers */}
        <MapContainer
          center={[19.076, 72.8777]}
          zoom={12}
          style={{ height: '100%', width: '100%' }}
          scrollWheelZoom={false}
          dragging={!L.Browser.mobile}
        >
          <TileLayer
            attribution='&copy; <a href="https://osm.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapUpdater points={mapPoints} />

          {me && <CircleMarker center={me} radius={7} pathOptions={{ color: '#fff', weight: 2, fillColor: '#2563EB', fillOpacity: 1 }} />}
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
          {route && <Polyline positions={route.coordinates} color="#3B82F6" weight={5} opacity={0.8} />}
        </MapContainer>
      </div>
      {route && (
        <p className="text-xs text-muted-foreground">
          {ROUTE_NOTE[route.source]} · {route.distanceKm.toFixed(2)} km
        </p>
      )}
    </div>
  );
}
