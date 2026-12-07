'use client';

// Live camera scanner, like scanning a UPI QR code: hold the phone over the meter or the number plate
// and it reads by itself (two matching reads in a row, usually under a second). If nothing is read
// after a few seconds it offers to type it instead, in the app's language.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Image as ImageIcon, Keyboard, X, Zap, ZapOff } from '@/components/icons';
import { useTranslation } from 'react-i18next';
import { GUIDE, readMeterFrame, readMeterPhoto } from '@/lib/meterOcr';
import { PLATE_GUIDE, readPlate, readPlateFrame } from '@/lib/plateOcr';

type Kind = 'meter' | 'plate';

export function LiveScanner({ kind, onFound, onType, onClose, className = '' }: {
  kind: Kind;
  onFound: (value: string) => void;
  onType: () => void;
  onClose?: () => void;
  className?: string;
}) {
  const { t } = useTranslation();
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const last = useRef<string | null>(null);
  const done = useRef(false);
  const [camError, setCamError] = useState(false);
  const [slow, setSlow] = useState(false);
  const [reading, setReading] = useState(false);
  const [torch, setTorch] = useState<boolean | null>(null);
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);
  const hwZoom = useRef<{ min: number; max: number } | null>(null);
  const [digital, setDigital] = useState(true); // no camera zoom on this phone: scale the preview instead
  const guide = kind === 'meter' ? GUIDE : PLATE_GUIDE;

  const stop = useCallback(() => { stream.current?.getTracks().forEach((tr) => tr.stop()); stream.current = null; }, []);
  const finish = useCallback((v: string) => {
    if (done.current) return;
    done.current = true;
    stop();
    navigator.vibrate?.(60);
    onFound(v);
  }, [stop, onFound]);

  useEffect(() => {
    let off = false;
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      .then((s) => {
        if (off) return s.getTracks().forEach((tr) => tr.stop());
        stream.current = s;
        const caps = (s.getVideoTracks()[0]?.getCapabilities?.() ?? {}) as { torch?: boolean; zoom?: { min: number; max: number } };
        setTorch(caps.torch ? false : null);
        if (caps.zoom && caps.zoom.max > 1) { hwZoom.current = caps.zoom; setDigital(false); }
        if (video.current) { video.current.srcObject = s; video.current.play().catch(() => {}); }
      })
      .catch(() => setCamError(true));
    const slowTimer = window.setTimeout(() => setSlow(true), 7000);
    return () => { off = true; window.clearTimeout(slowTimer); stop(); };
  }, [stop]);

  // Read a frame every 300 ms; accept when two reads in a row agree
  useEffect(() => {
    const id = window.setInterval(async () => {
      if (busy.current || done.current || !video.current) return;
      busy.current = true;
      let v: string | null = null;
      try {
        if (kind === 'meter') {
          const r = await readMeterFrame(video.current, hwZoom.current ? 1 : zoomRef.current);
          v = r ? String(r.value) : null;
        } else {
          v = await readPlateFrame(video.current, hwZoom.current ? 1 : zoomRef.current);
        }
      } catch { v = null; }
      busy.current = false;
      if (!v) return;
      const same = last.current != null && (kind === 'meter' ? Math.abs(Number(last.current) - Number(v)) <= 1 : last.current === v);
      if (same) finish(v);
      last.current = v;
    }, 300);
    return () => window.clearInterval(id);
  }, [kind, finish]);

  const fromPhoto = (f?: File) => {
    if (!f) return;
    const r = new FileReader();
    r.onload = async () => {
      setReading(true);
      busy.current = true; // pause the live reads while the photo is read
      const src = r.result as string;
      const v = kind === 'meter' ? (await readMeterPhoto(src).catch(() => null))?.value : await readPlate(src).catch(() => null);
      setReading(false);
      busy.current = false;
      if (v != null) finish(String(v));
      else setSlow(true);
    };
    r.readAsDataURL(f);
  };

  // Camera zoom when the phone supports it, otherwise a digital zoom of the preview (and of what we read)
  const setZoomLevel = async (z: number) => {
    setZoom(z); zoomRef.current = z;
    const track = stream.current?.getVideoTracks()[0];
    if (track && hwZoom.current) {
      const v = Math.min(hwZoom.current.max, Math.max(hwZoom.current.min, z));
      await track.applyConstraints({ advanced: [{ zoom: v } as MediaTrackConstraintSet] }).catch(() => { hwZoom.current = null; setDigital(true); });
    }
  };

  const toggleTorch = async () => {
    const track = stream.current?.getVideoTracks()[0];
    if (!track || torch === null) return;
    await track.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] }).then(() => setTorch(!torch)).catch(() => setTorch(null));
  };

  return (
    <div className={`relative overflow-hidden bg-black ${className}`} style={{ isolation: 'isolate' }}>
      {camError
        ? <p className="absolute inset-0 flex items-center justify-center p-8 text-center text-white/80">{t('scan2.noCamera')}</p>
        : <video ref={video} playsInline muted className="absolute inset-0 w-full h-full object-cover transition-transform duration-200"
            style={{ transform: digital && zoom > 1 ? `scale(${zoom})` : undefined }} />}

      {/* Guide box with a moving scan line */}
      <div className="absolute rounded-2xl border-[3px] border-primary shadow-[0_0_0_9999px_rgba(0,0,0,0.5)] overflow-hidden"
        style={{ left: `${guide.x * 100}%`, top: `${guide.y * 100}%`, width: `${guide.w * 100}%`, height: `${guide.h * 100}%` }}>
        <div className="scanline" />
      </div>
      <p className="absolute inset-x-0 text-center text-white font-semibold px-6" style={{ top: `calc(${guide.y * 100}% - 40px)` }}>
        {reading ? t('scan2.reading') : kind === 'meter' ? t('scan2.liveHint') : t('scan2.plateHint')}
      </p>

      {onClose && (
        <button onClick={() => { stop(); onClose(); }} className="absolute left-4 top-[calc(env(safe-area-inset-top,0px)+12px)] w-11 h-11 rounded-full bg-black/60 text-white flex items-center justify-center" aria-label={t('common.close')}>
          <X className="w-6 h-6" />
        </button>
      )}
      {torch !== null && (
        <button onClick={toggleTorch} className="absolute right-4 top-[calc(env(safe-area-inset-top,0px)+12px)] w-11 h-11 rounded-full bg-black/60 text-white flex items-center justify-center" aria-label={t('scan2.torch')}>
          {torch ? <ZapOff className="w-5 h-5" /> : <Zap className="w-5 h-5" />}
        </button>
      )}

      <div className="absolute inset-x-0 bottom-0 p-4 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] space-y-3">
        {slow && (
          <button onClick={() => { stop(); onType(); }} className="w-full rounded-2xl bg-white text-black p-4 text-left">
            <span className="block font-bold">{t('scan2.cantRead')}</span>
            <span className="block text-sm text-muted-foreground">{kind === 'meter' ? t('scan2.typeFare') : t('scan2.typePlate')}</span>
          </button>
        )}
        <div className="flex justify-center gap-2">
          {[1, 2, 3].map((z) => (
            <button key={z} onClick={() => setZoomLevel(z)} aria-pressed={zoom === z}
              className={`w-12 h-12 rounded-full text-sm font-bold ${zoom === z ? 'bg-primary text-black' : 'bg-black/60 text-white'}`}>{z}×</button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button onClick={() => file.current?.click()} className="h-14 rounded-2xl bg-white text-black flex items-center justify-center gap-2 font-semibold">
            <ImageIcon className="w-5 h-5" /> {t('scan2.gallery')}
          </button>
          <button onClick={() => { stop(); onType(); }} className="h-14 rounded-2xl bg-white text-black flex items-center justify-center gap-2 font-semibold">
            <Keyboard className="w-5 h-5" /> {kind === 'meter' ? t('scan2.type') : t('scan2.typeNumber')}
          </button>
        </div>
      </div>
      <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { fromPhoto(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
}

/** Full-screen plate scanner, opened from a button. */
export function PlateScannerOverlay({ open, onFound, onClose }: { open: boolean; onFound: (plate: string) => void; onClose: () => void }) {
  if (!open || typeof document === 'undefined') return null;
  // Drawn on <body>, so no page layout or animation can trap or hide it
  return createPortal(
    <div className="fixed inset-0 z-[260] bg-black flex flex-col">
      <LiveScanner kind="plate" className="flex-1 w-full" onClose={onClose} onType={onClose} onFound={(p) => { onFound(p); onClose(); }} />
    </div>,
    document.body,
  );
}
