'use client';

// Home: the map with one bottom sheet that walks a passenger through a ride.
//   idle   → where you are, "Where to?", recent places, check an auto / scan the meter / report a refusal
//   route  → the auto option with its fair fare, a waiting slider, Start ride
//   ride   → the auto you're in (plate, rating), share your location, "I've arrived · check meter"
// A ride can start without a destination: the GPS distance becomes the estimate at the end.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpDown, Ban, Camera, Clock, Flame, LocateFixed, MapPin, Moon, ScanLine, Search, Share2, Star, X } from '@/components/icons';
import { useTranslation } from 'react-i18next';
import { useAuthStore, useFareStore, usePlan, useRideStore } from '@/store';
import { geoApi, insightsApi, plateApi, type HeatCell, type Place } from '@/lib/api';
import { nearestArea } from '@/lib/areas';
import { calculateFare } from '@/lib/fare';
import { DEMO_MODE } from '@/lib/demoData';
import { lastKnownFix, locate, quickFix, recentPlaces, type LatLon } from '@/lib/location';
import { startRide, endRide } from '@/lib/ride';
import { prettyPlate } from '@/lib/plate';
import { SOSButton } from '@/components/complaint/SOSButton';
import { PlaceSearch } from '@/components/home/PlaceSearch';
import { QuickReport } from '@/components/home/QuickReport';
import { useToast } from '@/components/shared/Toast';

const AutoMap = dynamic(() => import('@/components/map/AutoMap'), { ssr: false });

const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// Small auto drawn in the option card
const AutoIcon = () => (
  <svg width="52" height="36" viewBox="0 0 96 64" aria-hidden="true">
    <path d="M14 46 V22 Q14 8 30 8 H56 Q66 8 70 18 L80 40 Q82 46 76 46 Z" fill="#000" />
    <path d="M22 22 Q22 15 30 15 H44 V32 H22 Z" fill="#FFC800" /><path d="M50 15 H58 Q63 15 65 21 L71 34 H50 Z" fill="#FFC800" />
    <rect x="10" y="40" width="72" height="8" rx="4" fill="#000" />
    <circle cx="26" cy="52" r="9" fill="#000" /><circle cx="74" cy="52" r="9" fill="#000" />
  </svg>
);

const BADGE_TONE: Record<string, string> = { good: 'bg-success text-white', avoid: 'bg-danger text-white', mixed: 'bg-warning text-black', new: 'bg-surface-2' };

export default function RidePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuthStore();
  const plan = usePlan();
  const fare = useFareStore();
  const { trip } = useRideStore();
  const [me, setMe] = useState<LatLon | null>(null);
  const [meName, setMeName] = useState('');
  const [locError, setLocError] = useState(false);
  const [searching, setSearching] = useState(false);
  const [routing, setRouting] = useState(false);
  const [hot, setHot] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);
  const [recent, setRecent] = useState<Place[]>([]);
  const [collapsed, setCollapsed] = useState(false);
  const dragY = useRef(0);
  const moved = useRef(false);
  const [drag, setDrag] = useState(0);

  // Where the passenger is: saved position at once, then the phone's location, then a street name
  const findMe = () => locate((f) => { setMe(f.position); setLocError(false); }, () => setLocError(true));
  // Links from the dashboard: /ride?search=1 opens "Where to?", /ride?hot=1 shows hotspots
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get('search')) setSearching(true);
    if (q.get('hot')) setHot(true);
  }, []);
  useEffect(() => {
    const saved = lastKnownFix();
    if (saved) setMe(saved.position);
    setRecent(recentPlaces().slice(0, 3));
    return findMe();
  }, []);
  const meKey = me ? `${me[0].toFixed(3)},${me[1].toFixed(3)}` : '';
  useEffect(() => {
    if (!me) return;
    geoApi.reverse(me[0], me[1]).then((r) => setMeName(r.display_name.split(',').slice(0, 2).join(','))).catch(() => {});
  }, [meKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (!trip) return; const tick = () => setNow(Date.now()); tick(); const id = setInterval(tick, 1000); return () => clearInterval(id); }, [trip]);

  const heat = useQuery({ queryKey: ['heatmap'], queryFn: insightsApi.heatmap, staleTime: 10 * 60 * 1000 }); // fetched early so hotspots show at once
  const describeHeat = (c: HeatCell) => {
    const rows = [[c.overcharge, t('hot.over')], [c.refusal, t('hot.refused')], [c.sos, t('hot.sos')], [c.other, t('hot.other')]]
      .filter(([n]) => Number(n) > 0).map(([n, l]) => `<div class="af-pop-row"><span>${l}</span><b>${n}</b></div>`).join('');
    return `<div class="af-pop"><p class="af-pop-t">${nearestArea(c.lat, c.lng)}</p><p class="af-pop-s">${t('hot.reports', { count: c.total })}</p>${rows}<p class="af-pop-tip">${t(c.refusal > c.overcharge ? 'hot.tipRefuse' : 'hot.tipMeter')}</p></div>`;
  };
  const auto = useQuery({ queryKey: ['plate', trip?.plate], queryFn: () => plateApi.get(trip!.plate!), enabled: !!trip?.plate });

  // Route + fair fare whenever pickup or destination changes
  const pickupPos = plan.pickup?.pos || me;
  useEffect(() => {
    if (!plan.drop || !pickupPos) return;
    let stale = false;
    setRouting(true);
    geoApi.route(pickupPos, plan.drop.pos)
      .then((r) => !stale && plan.set({ route: { coords: r.coordinates, km: r.distanceKm, min: r.durationMin, source: r.source } }))
      .catch(() => toast.error(t('common.error'), t('home.noRoute')))
      .finally(() => !stale && setRouting(false));
    return () => { stale = true; };
  }, [plan.drop?.pos[0], plan.drop?.pos[1], plan.pickup?.pos[0], plan.pickup?.pos[1], !!me]); // eslint-disable-line react-hooks/exhaustive-deps

  const estimate = useMemo(() => plan.route
    ? calculateFare({ distance: plan.route.km, waitingMinutes: plan.waiting, departureTime: new Date() })
    : null, [plan.route, plan.waiting]);

  // The estimate goes into the fare store so the meter check and the result can use it
  const commitEstimate = () => {
    if (!estimate || !plan.route) return;
    const input = { distance: plan.route.km, waitingMinutes: plan.waiting, departureTime: new Date() };
    fare.setFareInput(input);
    fare.setEstimate(estimate.totalFare, estimate.breakdown);
    fare.setRoute(plan.pickup?.name || meName || t('home.currentLocation'), plan.drop?.name || '', plan.route.km);
    fare.setMeterWaitingMinutes(null);
  };
  useEffect(() => { if (trip && estimate && !fare.estimatedFare) commitEstimate(); }, [trip, estimate]); // eslint-disable-line react-hooks/exhaustive-deps

  const swap = () => {
    const from = plan.pickup || (me ? { name: meName || t('home.currentLocation'), pos: me } : null);
    if (!from || !plan.drop) return;
    plan.set({ pickup: plan.drop, drop: from, route: null });
  };
  const goTo = (p: Place) => plan.set({ pickup: null, drop: { name: p.name || p.display_name.split(',')[0], pos: [Number(p.lat), Number(p.lon)] }, route: null });

  const onStart = async () => {
    setBusy(true);
    commitEstimate();
    try { await startRide({ plate: fare.ridePlate || undefined, startedBy: fare.ridePlate ? 'plate' : 'manual' }); }
    catch (e: any) { toast.error(t('common.error'), e.message || ''); }
    finally { setBusy(false); }
  };
  const quickStart = async () => {
    setBusy(true);
    await startRide({ startedBy: 'manual' }).catch((e) => toast.error(t('common.error'), e.message || ''));
    setBusy(false);
  };
  const onArrived = async () => {
    setBusy(true);
    if (!fare.estimatedFare) commitEstimate();
    await endRide();
    setBusy(false);
    router.push('/scan');
  };
  const checkNow = () => { commitEstimate(); router.push('/scan'); };

  const share = async () => {
    if (!trip) return;
    const fix = DEMO_MODE ? await quickFix() : null; // the demo app has no server for live links
    const link = fix ? `https://maps.google.com/?q=${fix.position[0]},${fix.position[1]}` : trip.shareUrl;
    const text = `${t('ride.shareText')} ${link}`;
    try { await navigator.share({ text }); } catch { window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank'); }
  };

  const mode = searching ? 'search' : trip ? 'ride' : plan.drop ? 'route' : 'idle';
  const first = user?.name?.split(' ')[0] || '';
  const inset = (collapsed ? 76 : mode === 'route' ? 440 : mode === 'ride' ? 330 : 400) + 68;

  return (
    <div className={`fixed inset-0 overflow-hidden ${mode === 'search' ? 'z-[60]' : ''}`}>
      <AutoMap me={me} pickup={plan.pickup?.pos} drop={plan.drop?.pos} route={plan.route?.coords}
        heat={hot ? heat.data?.cells || [] : null} describeHeat={describeHeat} bottomInset={inset} />

      {mode !== 'search' && (
        <>
          <div className="absolute top-0 inset-x-0 z-10 pt-[calc(env(safe-area-inset-top,0px)+12px)] px-4 flex items-center justify-between pointer-events-none">
            <Link href="/profile" className="pointer-events-auto w-12 h-12 rounded-full bg-white shadow-[var(--shadow-soft)] flex items-center justify-center text-lg font-bold" aria-label={t('nav.account')}>
              {first.charAt(0) || 'A'}
            </Link>
            <div className="pointer-events-auto"><SOSButton compact /></div>
          </div>

          {/* Map buttons, just above the sheet */}
          <div className="absolute right-4 z-10 flex flex-col gap-2" style={{ bottom: `calc(${inset}px + env(safe-area-inset-bottom,0px))` }}>
            <button onClick={() => setHot(!hot)} aria-pressed={hot} aria-label={t('home.hotspots')}
              className={`w-12 h-12 rounded-full shadow-[var(--shadow-soft)] flex items-center justify-center ${hot ? 'bg-black text-primary' : 'bg-white'}`}>
              <Flame className="w-5 h-5" />
            </button>
            <button onClick={() => { findMe(); }} aria-label={t('home.myLocation')} className="w-12 h-12 rounded-full bg-white shadow-[var(--shadow-soft)] flex items-center justify-center">
              <LocateFixed className="w-5 h-5" />
            </button>
          </div>
        </>
      )}

      <section style={drag ? { transform: `translateY(${drag}px)` } : undefined} className={`sheet absolute inset-x-0 z-10 transition-transform ${drag ? 'duration-0' : 'duration-200'} ${mode === 'search' ? 'top-0 bottom-0 rounded-none' : 'bottom-[calc(68px+env(safe-area-inset-bottom,0px))] pb-4'}`}>
        {mode !== 'search' && (
          <button aria-label={collapsed ? t('home.expand') : t('home.collapse')} aria-expanded={!collapsed}
            onClick={() => { if (!moved.current) setCollapsed(!collapsed); }}
            onPointerDown={(e) => { dragY.current = e.clientY; moved.current = false; e.currentTarget.setPointerCapture(e.pointerId); }}
            onPointerMove={(e) => {
              if (!dragY.current) return;
              const d = e.clientY - dragY.current;
              if (Math.abs(d) > 6) moved.current = true;
              setDrag(collapsed ? Math.min(0, d) : Math.max(0, d)); // the sheet follows the finger
            }}
            onPointerUp={(e) => {
              const d = e.clientY - dragY.current;
              dragY.current = 0;
              setDrag(0);
              if (Math.abs(d) > 40) setCollapsed(d > 0);
            }}
            className="w-full h-10 flex justify-center items-center touch-none cursor-grab"><span className="grabber" /></button>
        )}
        <div className={collapsed && mode !== 'search' ? 'max-h-[76px] overflow-hidden' : ''}>
        {mode === 'search' && (
          <div className="h-full pt-[env(safe-area-inset-top,0px)]">
            <PlaceSearch me={me} pickup={plan.pickup} onClose={() => setSearching(false)}
              onDone={(pickup, drop) => { plan.set({ pickup, drop, route: null }); setSearching(false); }} />
          </div>
        )}

        {mode === 'idle' && (
          <div className="px-5 pt-1 space-y-4">
            {hot ? <p className="text-sm">{t('home.hotspotsHint')} {t('hot.tapHint')}</p> : (
              <p className="flex items-center gap-2 text-sm text-muted-foreground min-h-5">
                <MapPin className="w-4 h-4 shrink-0 text-black" />
                <span className="truncate">{locError ? t('home.locationOff') : meName ? `${t('home.youAreAt')} ${meName}` : t('report.locating')}</span>
              </p>
            )}
            <div className="flex gap-2">
              <button onClick={() => setSearching(true)} className="flex-1 h-14 rounded-2xl bg-surface-2 flex items-center gap-3 px-4 text-left">
                <Search className="w-5 h-5" aria-hidden="true" />
                <span className="text-lg font-semibold wide">{t('home.whereTo')}</span>
              </button>
              <button onClick={quickStart} disabled={busy} className="h-14 px-4 rounded-2xl bg-black text-primary font-semibold text-sm shrink-0">{t('home.justStart')}</button>
            </div>
            {recent.length > 0 && (
              <ul className="-mt-1">
                {recent.map((p) => (
                  <li key={`${p.lat},${p.lon}`}>
                    <button onClick={() => goTo(p)} className="w-full flex items-center gap-3 py-2.5 text-left">
                      <span className="w-9 h-9 rounded-full bg-surface-2 flex items-center justify-center shrink-0"><Clock className="w-4 h-4" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold truncate">{p.name || p.display_name.split(',')[0]}</span>
                        <span className="block text-xs text-muted-foreground truncate">{p.display_name}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { href: '/plate', icon: ScanLine, label: t('dash.sCheck') },
                { href: '/scan', icon: Camera, label: t('dash.sMeter') },
                { onClick: () => setReporting(true), icon: Ban, label: t('dash.sRefused') },
              ].map(({ href, onClick, icon: Icon, label }) => {
                const cls = 'h-[72px] rounded-2xl bg-surface-2 flex flex-col items-center justify-center gap-1.5';
                const inner = <><Icon className="w-6 h-6" aria-hidden="true" /><span className="text-[13px] font-semibold">{label}</span></>;
                return href ? <Link key={label} href={href} className={cls}>{inner}</Link> : <button key={label} onClick={onClick} className={cls}>{inner}</button>;
              })}
            </div>
          </div>
        )}

        {mode === 'route' && (
          <div className="px-5 pt-1 space-y-4">
            {/* From / to, with a one-tap swap (e.g. you are at the place you typed as the destination) */}
            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0 rounded-2xl bg-surface-2 px-3.5 py-2.5 grid grid-cols-[14px_1fr] gap-x-3 items-center">
                <span className="w-2.5 h-2.5 rounded-full bg-black justify-self-center" aria-hidden="true" />
                <p className="text-[15px] text-muted-foreground truncate">{plan.pickup?.name || meName || t('home.currentLocation')}</p>
                <span className="w-px h-3 bg-black/30 justify-self-center" aria-hidden="true" /><span />
                <span className="w-2.5 h-2.5 bg-black justify-self-center" aria-hidden="true" />
                <p className="text-[17px] font-bold truncate">{plan.drop?.name}</p>
              </div>
              <div className="flex flex-col gap-2 shrink-0">
                <button onClick={swap} disabled={!plan.pickup && !me} className="w-11 h-11 rounded-full bg-surface-2 flex items-center justify-center" aria-label={t('home.swap')}>
                  <ArrowUpDown className="w-5 h-5" />
                </button>
                <button onClick={() => plan.reset()} className="w-11 h-11 rounded-full bg-surface-2 flex items-center justify-center" aria-label={t('common.close')}>
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* The auto option, with its fair fare */}
            <div className="rounded-2xl border-2 border-black p-3.5 flex items-center gap-3">
              <AutoIcon />
              <div className="flex-1 min-w-0">
                <p className="font-bold">{t('home.autoMeter')}</p>
                <p className="text-sm text-muted-foreground">
                  {routing || !plan.route ? t('home.findingRoute') : `${plan.route.km.toFixed(1)} km${plan.route.min ? ` · ${plan.route.min} min` : ''}`}
                </p>
              </div>
              <div className="text-right">
                {estimate ? <p className="wide tabular text-[28px] font-bold leading-none">₹{estimate.totalFare}</p> : <span className="block w-16 h-7 rounded bg-surface-2 animate-pulse" />}
                {estimate && <p className="text-xs text-muted-foreground mt-1">₹{estimate.fareRangeMin}–{estimate.fareRangeMax}</p>}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-sm font-semibold mb-2">
                <label htmlFor="waiting">{t('home.waiting')}</label>
                <span className="tabular">{plan.waiting ? `+${plan.waiting} min` : t('home.noWaiting')}</span>
              </div>
              <input id="waiting" type="range" min={0} max={30} value={plan.waiting} className="slider"
                style={{ ['--fill' as any]: `${(plan.waiting / 30) * 100}%` }}
                onChange={(e) => plan.set({ waiting: Number(e.target.value) })} />
              {estimate?.isNightSurcharge && <p className="mt-2 text-sm flex items-center gap-1.5"><Moon className="w-4 h-4" /> {t('home.nightOn')}</p>}
            </div>

            <div className="grid grid-cols-[1fr_auto] gap-3">
              <button onClick={onStart} disabled={!estimate || busy} className="btn-primary h-14 text-lg">{t('home.startRide')}</button>
              <button onClick={checkNow} disabled={!estimate} className="btn-ghost h-14 px-5">{t('home.checkNow')}</button>
            </div>
          </div>
        )}

        {mode === 'ride' && trip && (
          <div className="px-5 pt-1 space-y-4">
            <div className="flex items-center justify-between">
              <p className="font-bold flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-success animate-pulse" aria-hidden="true" />
                {t('ride.onRide')} <span className="tabular font-medium text-muted-foreground">{mmss(now - +new Date(trip.startedAt))}</span>
              </p>
              <button onClick={share} className="h-10 px-4 rounded-full bg-surface-2 flex items-center gap-2 text-sm font-semibold">
                <Share2 className="w-4 h-4" /> {t('ride.share')}
              </button>
            </div>

            {/* The auto you're in */}
            {trip.plate ? (
              <div className="rounded-2xl bg-surface-2 p-3.5 flex items-center gap-3">
                <span className="px-3 py-2 rounded-lg border-[3px] border-black bg-white font-bold tracking-widest text-[15px] whitespace-nowrap">{prettyPlate(trip.plate)}</span>
                <div className="flex-1 min-w-0 text-sm">
                  {auto.data?.rating != null && <p className="font-semibold flex items-center gap-1"><Star className="w-4 h-4 fill-primary text-primary" /> {auto.data.rating} · {auto.data.reviewCount} {t('plate.reviews')}</p>}
                  {auto.data && <span className={`inline-block mt-1 px-2 py-0.5 rounded-md text-xs font-semibold ${BADGE_TONE[auto.data.badge]}`}>{t(`plate.badge.${auto.data.badge}`)}</span>}
                </div>
              </div>
            ) : (
              <Link href="/plate" className="rounded-2xl bg-surface-2 p-3.5 flex items-center gap-3 font-semibold">
                <ScanLine className="w-5 h-5" /> {t('home.addPlate')}
              </Link>
            )}

            {fare.estimatedFare ? (
              <div className="flex items-baseline justify-between">
                <span className="text-muted-foreground">{t('home.fairFare')}{plan.drop ? ` · ${plan.drop.name}` : ''}</span>
                <span className="wide tabular text-[28px] font-bold">₹{fare.estimatedFare}</span>
              </div>
            ) : (
              <button onClick={() => setSearching(true)} className="w-full h-12 rounded-2xl border border-line flex items-center gap-3 px-4 font-semibold">
                <Search className="w-5 h-5" /> {t('home.addDestination')}
              </button>
            )}
            <button onClick={onArrived} disabled={busy} className="btn-dark w-full h-14 text-lg">{t('home.arrived')}</button>
          </div>
        )}
        </div>
      </section>

      <QuickReport open={reporting} onClose={() => setReporting(false)} />
    </div>
  );
}
