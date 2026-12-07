'use client';

// Home: the map with one bottom sheet that walks the passenger through a ride in a few taps.
//   idle   → "Where to?", check an auto, scan the meter, report a refusal
//   route  → fair fare for the trip, a waiting-time slider, Start ride
//   ride   → live ride: share link, "I've arrived · check meter"
// Without a destination the ride can still start: the GPS distance becomes the estimate at the end.
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Ban, Camera, Flame, Moon, Plus, ScanLine, Search, Share2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuthStore, useFareStore, usePlan, useRideStore } from '@/store';
import { geoApi, insightsApi, plateApi } from '@/lib/api';
import { calculateFare } from '@/lib/fare';
import { DEMO_MODE } from '@/lib/demoData';
import { lastKnownFix, locate, quickFix, type LatLon } from '@/lib/location';
import { startRide, endRide } from '@/lib/ride';
import { prettyPlate } from '@/lib/plate';
import { SOSButton } from '@/components/complaint/SOSButton';
import { PlaceSearch } from '@/components/home/PlaceSearch';
import { FareMeter } from '@/components/home/FareMeter';
import { useToast } from '@/components/shared/Toast';

const AutoMap = dynamic(() => import('@/components/map/AutoMap'), { ssr: false });

const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export default function Home() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuthStore();
  const plan = usePlan();
  const fare = useFareStore();
  const { trip } = useRideStore();
  const [me, setMe] = useState<LatLon | null>(() => lastKnownFix()?.position || null);
  const [searching, setSearching] = useState(false);
  const [routing, setRouting] = useState(false);
  const [hot, setHot] = useState(false);
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => locate((f) => setMe(f.position)), []);
  useEffect(() => { if (!trip) return; const tick = () => setNow(Date.now()); tick(); const id = setInterval(tick, 1000); return () => clearInterval(id); }, [trip]);

  const heat = useQuery({ queryKey: ['heatmap'], queryFn: insightsApi.heatmap, enabled: hot });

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

  // The estimate goes into the fare store so the meter check and the result screen can use it
  const commitEstimate = () => {
    if (!estimate || !plan.route) return;
    const input = { distance: plan.route.km, waitingMinutes: plan.waiting, departureTime: new Date() };
    fare.setFareInput(input);
    fare.setEstimate(estimate.totalFare, estimate.breakdown);
    fare.setRoute(plan.pickup?.name || t('home.currentLocation'), plan.drop?.name || '', plan.route.km);
    fare.setMeterWaitingMinutes(null);
  };

  const onStart = async () => {
    setBusy(true);
    commitEstimate();
    try { await startRide({ plate: fare.ridePlate || undefined, startedBy: fare.ridePlate ? 'plate' : 'manual' }); }
    catch (e: any) { toast.error(t('common.error'), e.message || ''); }
    finally { setBusy(false); }
  };

  const onArrived = async () => {
    setBusy(true);
    if (!fare.estimatedFare) commitEstimate();
    await endRide();
    setBusy(false);
    router.push('/scan');
  };

  const checkNow = () => { commitEstimate(); router.push('/scan'); };

  // Destination added during a ride: its estimate becomes the fare to check against
  useEffect(() => { if (trip && estimate && !fare.estimatedFare) commitEstimate(); }, [trip, estimate]); // eslint-disable-line react-hooks/exhaustive-deps

  const refuse = async () => {
    const fix = await quickFix();
    await plateApi.refusal({ plate: fare.ridePlate || undefined, location: fix ? { lat: fix.position[0], lng: fix.position[1] } : undefined })
      .then(() => toast.success(t('plate.refusalSent'), t('plate.refusalSentHint')))
      .catch((e) => toast.error(t('common.error'), e.message || ''));
  };

  const share = async () => {
    if (!trip) return;
    // The demo app has no server for live links, so it shares the current spot on Google Maps
    const fix = DEMO_MODE ? await quickFix() : null;
    const link = fix ? `https://maps.google.com/?q=${fix.position[0]},${fix.position[1]}` : trip.shareUrl;
    const text = `${t('ride.shareText')} ${link}`;
    try { await navigator.share({ text }); } catch { window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank'); }
  };

  const mode = searching ? 'search' : trip ? 'ride' : plan.drop ? 'route' : 'idle';
  const first = user?.name?.split(' ')[0] || '';

  return (
    <div className={`fixed inset-0 overflow-hidden ${mode === 'search' ? 'z-[60]' : ''}`}>
      <AutoMap me={me} pickup={plan.pickup?.pos} drop={plan.drop?.pos} route={plan.route?.coords}
        heat={hot ? heat.data?.cells || [] : null} bottomInset={mode === 'route' ? 420 : 300} />

      {/* Floating top: account, hotspots, SOS */}
      {mode !== 'search' && (
        <div className="absolute top-0 inset-x-0 pt-[calc(env(safe-area-inset-top,0px)+12px)] px-4 flex items-start justify-between gap-3 pointer-events-none">
          <Link href="/profile" className="pointer-events-auto w-12 h-12 rounded-full bg-white shadow-[var(--shadow-soft)] flex items-center justify-center text-lg font-bold" aria-label={t('nav.profile')}>
            {first.charAt(0) || 'A'}
          </Link>
          <div className="flex flex-col items-end gap-2 pointer-events-auto">
            <SOSButton compact />
            <button onClick={() => setHot(!hot)} aria-pressed={hot}
              className={`h-10 px-3.5 rounded-full shadow-[var(--shadow-soft)] flex items-center gap-1.5 text-sm font-semibold ${hot ? 'bg-black text-primary' : 'bg-white'}`}>
              <Flame className="w-4 h-4" aria-hidden="true" /> {t('home.hotspots')}
            </button>
          </div>
        </div>
      )}

      {/* The sheet */}
      <section className={`sheet absolute inset-x-0 bottom-0 ${mode === 'search' ? 'top-0 rounded-none z-[60]' : 'z-10'} ${mode === 'idle' ? 'pb-[calc(env(safe-area-inset-bottom,0px)+84px)]' : 'pb-[calc(env(safe-area-inset-bottom,0px)+16px)]'}`}>
        {mode === 'search' && (
          <div className="h-full pt-[env(safe-area-inset-top,0px)]">
            <PlaceSearch me={me} pickup={plan.pickup}
              onClose={() => setSearching(false)}
              onDone={(pickup, drop) => { plan.set({ pickup, drop, route: null }); setSearching(false); }} />
          </div>
        )}

        {mode === 'idle' && (
          <div className="px-5 pt-4 space-y-4">
            {hot && <p className="text-sm text-muted-foreground">{t('home.hotspotsHint')}</p>}
            <button onClick={() => setSearching(true)} className="w-full h-14 rounded-2xl bg-surface-2 flex items-center gap-3 px-4 text-left">
              <Search className="w-5 h-5" aria-hidden="true" />
              <span className="text-lg font-semibold wide">{t('home.whereTo')}</span>
            </button>
            <div className="grid grid-cols-2 gap-3">
              <Link href="/plate" className="h-[92px] rounded-2xl bg-primary p-4 flex flex-col justify-between active:scale-[0.98] transition-transform">
                <ScanLine className="w-6 h-6" aria-hidden="true" />
                <span className="font-semibold leading-tight">{t('home.checkAuto')}</span>
              </Link>
              <button onClick={() => router.push('/scan')} className="h-[92px] rounded-2xl bg-black text-white p-4 flex flex-col justify-between text-left active:scale-[0.98] transition-transform">
                <Camera className="w-6 h-6 text-primary" aria-hidden="true" />
                <span className="font-semibold leading-tight">{t('nav.scanMeter')}</span>
              </button>
            </div>
            <button onClick={refuse} className="w-full h-12 rounded-2xl border border-line flex items-center justify-center gap-2 font-semibold">
              <Ban className="w-5 h-5" aria-hidden="true" /> {t('plate.refused')}
            </button>
          </div>
        )}

        {mode === 'route' && (
          <div className="px-5 pt-3 space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex-1 min-w-0">
                <p className="font-semibold truncate">{plan.pickup?.name || t('home.currentLocation')} → {plan.drop?.name}</p>
                <p className="text-sm text-muted-foreground">
                  {routing || !plan.route ? t('home.findingRoute') : `${plan.route.km.toFixed(1)} km${plan.route.min ? ` · ${plan.route.min} min` : ''}`}
                </p>
              </div>
              <button onClick={() => plan.reset()} className="w-10 h-10 -mr-2 rounded-full bg-surface-2 flex items-center justify-center shrink-0" aria-label={t('common.close')}>
                <X className="w-5 h-5" />
              </button>
            </div>

            {estimate ? (
              <FareMeter amount={estimate.totalFare} label={t('home.fairFare')}
                sub={t('home.fairRange', { min: estimate.fareRangeMin, max: estimate.fareRangeMax })} />
            ) : <div className="h-[104px] rounded-2xl bg-surface-2 animate-pulse" />}

            <div>
              <div className="flex justify-between text-sm font-semibold mb-2">
                <label htmlFor="waiting">{t('home.waiting')}</label>
                <span className="tabular">{plan.waiting} min</span>
              </div>
              <input id="waiting" type="range" min={0} max={30} step={1} value={plan.waiting} className="slider"
                style={{ ['--fill' as any]: `${(plan.waiting / 30) * 100}%` }}
                onChange={(e) => plan.set({ waiting: Number(e.target.value) })} />
              {estimate?.isNightSurcharge && (
                <p className="mt-2 text-sm flex items-center gap-1.5"><Moon className="w-4 h-4" /> {t('home.nightOn')}</p>
              )}
            </div>

            <Link href="/plate" className="flex items-center gap-2 text-sm font-semibold">
              {fare.ridePlate
                ? <span className="px-3 py-1.5 rounded-lg border-2 border-black font-bold tracking-wider">{prettyPlate(fare.ridePlate)}</span>
                : <><Plus className="w-4 h-4" /> {t('home.addPlate')}</>}
            </Link>

            <div className="grid grid-cols-[1fr_auto] gap-3">
              <button onClick={onStart} disabled={!estimate || busy} className="btn-primary h-14 text-lg">{t('home.startRide')}</button>
              <button onClick={checkNow} disabled={!estimate} className="btn-ghost h-14 px-5">{t('home.checkNow')}</button>
            </div>
          </div>
        )}

        {mode === 'ride' && trip && (
          <div className="px-5 pt-3 space-y-4">
            <div className="flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-success animate-pulse shrink-0" aria-hidden="true" />
              <div className="flex-1 min-w-0">
                <p className="font-semibold">{t('ride.onRide')} <span className="tabular text-muted-foreground font-medium">· {mmss(now - +new Date(trip.startedAt))}</span></p>
                <p className="text-sm text-muted-foreground truncate">
                  {trip.plate ? prettyPlate(trip.plate) : t('ride.familyCanFollow')}
                  {plan.drop ? ` · ${plan.drop.name}` : ''}
                </p>
              </div>
              <button onClick={share} className="h-11 px-4 rounded-full bg-surface-2 flex items-center gap-2 text-sm font-semibold shrink-0">
                <Share2 className="w-4 h-4" /> {t('ride.share')}
              </button>
            </div>
            {fare.estimatedFare
              ? <FareMeter amount={fare.estimatedFare} label={t('home.fairFare')} sub={t('home.payOnly')} />
              : <button onClick={() => setSearching(true)} className="w-full h-12 rounded-2xl bg-surface-2 flex items-center gap-3 px-4 font-semibold">
                  <Search className="w-5 h-5" /> {t('home.addDestination')}
                </button>}
            <button onClick={onArrived} disabled={busy} className="btn-dark w-full h-14 text-lg">{t('home.arrived')}</button>
          </div>
        )}
      </section>
    </div>
  );
}
