'use client';

// A pickup or drop box that works like ride-hailing apps:
// - on focus: "Use current location" (pickup), places near you, and your recent places
// - while typing: search results, nearest to you first, with how far away each is
// - arrow keys move through the list, Enter (or the keyboard's Go/Search key) picks; Esc closes
import React, { useEffect, useId, useRef, useState } from 'react';
import { Clock, Crosshair, Loader2, MapPin, Navigation, Search } from 'lucide-react';
import { geoApi, type Place } from '@/lib/api';
import { distanceKm, formatDistance, recentPlaces, type LatLon } from '@/lib/location';

type Kind = 'current' | 'nearby' | 'recent' | 'search';
interface Option { kind: Kind; place?: Place; title: string; subtitle?: string }

const ICONS: Record<Kind, React.ElementType> = { current: Navigation, nearby: MapPin, recent: Clock, search: Search };
const HEADINGS: Partial<Record<Kind, string>> = { nearby: 'Nearby', recent: 'Recent' };

// Nearby places for a position (~100 m), so reopening the box does not ask the server again
const nearbyCache = new Map<string, Place[]>();

interface PlaceInputProps {
  label: string;
  placeholder: string;
  tone: 'pickup' | 'dropoff';
  text: string;
  onTextChange: (text: string) => void;
  onSelect: (place: Place) => void;
  /** The passenger's position, used to rank results and list nearby places */
  near: LatLon | null;
  /** Pickup only: offer "Use current location" and a locate button */
  onUseCurrentLocation?: () => void;
  locating?: boolean;
}

export function PlaceInput({
  label, placeholder, tone, text, onTextChange, onSelect, near, onUseCurrentLocation, locating,
}: PlaceInputProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Place[] | null>(null); // null = not searched yet
  const [searching, setSearching] = useState(false);
  const [nearby, setNearby] = useState<Place[]>([]);
  const [active, setActive] = useState(0);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestQuery = useRef('');

  const typing = text.trim().length >= 2 && results !== null;

  // Places around the passenger, loaded when the box opens
  useEffect(() => {
    if (!open || !near) return;
    const key = `${near[0].toFixed(3)},${near[1].toFixed(3)}`;
    if (nearbyCache.has(key)) return setNearby(nearbyCache.get(key)!);
    geoApi.nearby(near[0], near[1]).then((places) => {
      nearbyCache.set(key, places);
      setNearby(places);
    }).catch(() => {});
  }, [open, near?.[0], near?.[1]]);

  const runSearch = async (q: string) => {
    latestQuery.current = q;
    setSearching(true);
    try {
      const found = await geoApi.search(q, near);
      if (latestQuery.current === q) setResults(found); // ignore answers to older keystrokes
      return found;
    } catch {
      if (latestQuery.current === q) setResults([]);
      return [];
    } finally {
      if (latestQuery.current === q) setSearching(false);
    }
  };

  const handleChange = (value: string) => {
    onTextChange(value);
    setOpen(true);
    setActive(0);
    if (debounce.current) clearTimeout(debounce.current);
    if (value.trim().length < 2) {
      latestQuery.current = '';
      setResults(null);
      setSearching(false);
      return;
    }
    debounce.current = setTimeout(() => runSearch(value.trim()), 300);
  };

  const subtitleFor = (p: Place) => {
    const away = near ? formatDistance(distanceKm(near, [parseFloat(p.lat), parseFloat(p.lon)])) : null;
    return [away, p.address].filter(Boolean).join(' · ');
  };

  const options: Option[] = typing
    ? results!.map((p) => ({ kind: 'search', place: p, title: p.name || p.display_name, subtitle: subtitleFor(p) }))
    : [
        ...(onUseCurrentLocation ? [{ kind: 'current' as const, title: 'Use current location', subtitle: locating ? 'Finding you…' : undefined }] : []),
        ...nearby.map((p) => ({ kind: 'nearby' as const, place: p, title: p.name || p.display_name, subtitle: subtitleFor(p) })),
        ...recentPlaces().map((p) => ({ kind: 'recent' as const, place: p, title: p.name || p.display_name, subtitle: subtitleFor(p) })),
      ];

  const choose = (option: Option | undefined) => {
    if (!option) return;
    if (option.kind === 'current') onUseCurrentLocation?.();
    else if (option.place) onSelect(option.place);
    setOpen(false);
    setResults(null);
  };

  const handleKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, options.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Escape') {
      setOpen(false);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const q = text.trim();
      // Typed faster than the search: search now and take the best match
      if (q.length >= 2 && (results === null || searching || latestQuery.current !== q)) {
        if (debounce.current) clearTimeout(debounce.current);
        const found = await runSearch(q);
        if (found[0]) choose({ kind: 'search', place: found[0], title: found[0].display_name });
        return;
      }
      choose(options[active]);
    }
  };

  const dot = tone === 'pickup' ? 'bg-success' : 'bg-danger'; // green = from, red = to
  const showList = open && (options.length > 0 || searching || typing);

  return (
    <div className={`relative ${showList ? 'z-[1002]' : 'z-10'}`}>
      <label className="section-label" htmlFor={`${listId}-input`}>{label}</label>
      <div className="relative">
        <span className={`absolute left-4 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full ${dot} z-[1]`} aria-hidden="true" />
        <input
          id={`${listId}-input`}
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          enterKeyHint="search"
          autoComplete="off"
          value={text}
          onChange={(e) => handleChange(e.target.value)}
          onFocus={(e) => { setOpen(true); e.target.select(); }}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`field pl-10 ${onUseCurrentLocation ? 'pr-12' : ''}`}
        />
        {onUseCurrentLocation && (
          <button
            type="button"
            onClick={onUseCurrentLocation}
            aria-label="Use my current location"
            className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center text-muted-foreground"
          >
            {locating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Crosshair className="w-5 h-5" />}
          </button>
        )}
      </div>

      {showList && (
        <ul id={listId} role="listbox" className="absolute z-[1001] w-full bg-surface rounded-2xl mt-2 max-h-72 overflow-y-auto shadow-lift py-1">
          {searching && !typing && <li className="px-4 py-3 text-sm text-muted-foreground">Searching…</li>}
          {typing && options.length === 0 && !searching && (
            <li className="px-4 py-3 text-sm text-muted-foreground">No places found. Try another name or area.</li>
          )}
          {options.map((o, i) => {
            const Icon = ICONS[o.kind];
            const heading = HEADINGS[o.kind];
            const showHeading = heading && o.kind !== options[i - 1]?.kind; // first of its group
            return (
              <React.Fragment key={`${o.kind}-${i}`}>
                {showHeading && (
                  <li role="presentation" className="px-4 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {heading}
                  </li>
                )}
                <li
                  role="option"
                  aria-selected={i === active}
                  // mousedown (not click) so the input does not lose focus and close the list first
                  onMouseDown={(e) => { e.preventDefault(); choose(o); }}
                  onMouseEnter={() => setActive(i)}
                  className={`flex items-start gap-3 px-4 py-3 min-h-11 cursor-pointer ${i === active ? 'bg-primary/40' : ''}`}
                >
                  <Icon className="w-4 h-4 mt-0.5 shrink-0 text-muted-foreground" />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium truncate">{o.title}</span>
                    {o.subtitle && <span className="block text-xs text-muted-foreground truncate">{o.subtitle}</span>}
                  </span>
                </li>
              </React.Fragment>
            );
          })}
        </ul>
      )}
    </div>
  );
}
