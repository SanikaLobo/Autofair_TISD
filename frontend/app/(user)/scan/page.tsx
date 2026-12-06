'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, Upload, Check, Zap, Info, ChevronRight, Video, Clock, Keyboard } from 'lucide-react';
import { useFareStore } from '@/store';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { UNSUPPORTED_IMAGE_MESSAGE } from '@/lib/imageUtils';
import { decodeSevenSegment } from '@/lib/sevenSegment';

// ─────────────────────────────────────────────────────────────
// CANVAS PRE-PROCESSING PIPELINE
// ─────────────────────────────────────────────────────────────

/**
  * Crop the center region of a canvas (where meter digits typically live).
    * Returns a new offscreen canvas with just that region, scaled up 2×.
      */
const extractROI = (source: HTMLCanvasElement): HTMLCanvasElement => {
  const { width, height } = source;

  // ROI: center 72% width, middle 45% height
  const roiX = Math.floor(width * 0.14);
  const roiY = Math.floor(height * 0.28);
  const roiW = Math.floor(width * 0.72);
  const roiH = Math.floor(height * 0.45);

  const scale = 2; // upscale for Tesseract accuracy
  const out = document.createElement('canvas');
  out.width = roiW * scale;
  out.height = roiH * scale;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(source, roiX, roiY, roiW, roiH, 0, 0, out.width, out.height);
  return out;
};

/**
  * Full pre-processing: ROI crop only (OCR.space works best on raw RGB images)
    */
const preprocessFrame = (video: HTMLVideoElement): string => {
  const raw = document.createElement('canvas');
  raw.width = video.videoWidth || 640;
  raw.height = video.videoHeight || 480;
  raw.getContext('2d')!.drawImage(video, 0, 0);

  const cropped = extractROI(raw);
  return cropped.toDataURL('image/jpeg', 0.9);
};

/**
  * Pre-process an uploaded/captured image dataURL
    */
const preprocessImage = (dataUrl: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const raw = document.createElement('canvas');
      const scale = Math.min(1, 1600 / img.width);
      raw.width = img.width * scale;
      raw.height = img.height * scale;
      raw.getContext('2d')!.drawImage(img, 0, 0, raw.width, raw.height);

      const cropped = extractROI(raw);
      resolve(cropped.toDataURL('image/jpeg', 0.9));
    };
    img.onerror = () => reject(new Error(UNSUPPORTED_IMAGE_MESSAGE));
    img.src = dataUrl;
  });
};

// ─────────────────────────────────────────────────────────────
// OCR.SPACE API
// ─────────────────────────────────────────────────────────────

import { ocrApi } from '@/lib/api';
import { IS_MOBILE_BUILD } from '@/lib/platform';
import { extractFareFromText } from '@/lib/meterText';
import { waitingChargeFor } from '@/lib/fare';
import { FlowSteps } from '@/components/shared/FlowSteps';

type OCRResult = { extracted: number | null; conf: number; rawText: string; error?: string; engine?: 'sevenseg' | 'ocrspace' | 'tesseract' };

// Offline fallback: Tesseract.js running in the browser (digits only)
let tesseractWorkerPromise: Promise<any> | null = null;
const runTesseractFallback = async (imageData: string): Promise<OCRResult> => {
  try {
    if (!tesseractWorkerPromise) {
      tesseractWorkerPromise = (async () => {
        const { createWorker } = await import('tesseract.js');
        // The app loads the reader from its own files (copied by scripts/copy-ocr-assets.mjs),
        // so it works offline; the website loads them from the jsDelivr CDN.
        const local = `${window.location.origin}/ocr`;
        const worker = IS_MOBILE_BUILD
          ? await createWorker('eng', 1, {
              workerPath: `${local}/worker.min.js`,
              corePath: `${local}/tesseract-core-simd-lstm.wasm.js`,
              langPath: local,
              gzip: false, // the model is bundled unzipped (see the copy script)
              workerBlobURL: false,
            })
          : await createWorker('eng');
        await worker.setParameters({
          tessedit_char_whitelist: '0123456789.',
          tessedit_pageseg_mode: '6' as any,
        });
        return worker;
      })();
    }
    const worker = await tesseractWorkerPromise;
    const { data } = await worker.recognize(imageData);
    const rawText = data.text || '';
    const extracted = extractFareFromText(rawText);
    // Offline OCR is unreliable on real meters: cap confidence so the passenger is asked to confirm the value
    return { extracted, conf: extracted !== null ? Math.min(55, Math.round(data.confidence || 0)) : 0, rawText, engine: 'tesseract' };
  } catch (err: any) {
    tesseractWorkerPromise = null;
    return { extracted: null, conf: 0, rawText: '', error: err?.message || 'Offline OCR failed.', engine: 'tesseract' };
  }
};

// Fast on-device reader for seven-segment meter digits (no network, no rate limit)
const runSevenSegment = async (imageData: string): Promise<OCRResult | null> => {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('decode failed'));
      el.src = imageData;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const gray = new Uint8Array(width * height);
    for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
      gray[i] = (data[p] * 299 + data[p + 1] * 587 + data[p + 2] * 114) / 1000;
    }
    const t0 = performance.now();
    const seg = decodeSevenSegment(gray, width, height);
    console.log('[seven-segment]', seg ? seg.text : 'no confident reading', `${width}x${height}`, `${Math.round(performance.now() - t0)}ms`);
    if (!seg) return null;
    const extracted = extractFareFromText(seg.text);
    if (extracted === null) return null;
    return { extracted, conf: Math.round(seg.confidence * 100), rawText: seg.text, engine: 'sevenseg' };
  } catch (err) {
    console.warn('[seven-segment] error', err);
    return null;
  }
};

// Primary: OCR.space Engine 2 via backend. Falls back to Tesseract.js if the cloud call fails.
const runOCRSpace = async (imageData: string): Promise<OCRResult> => {
  // Stage 1: on-device seven-segment decoder. Stage 2: OCR.space. Stage 3: Tesseract.js.
  const local = await runSevenSegment(imageData);
  if (local) return local;
  try {
    const res = await ocrApi.scanMeter({ image: imageData });
    if (!res.success || !res.text) {
      return runTesseractFallback(imageData);
    }

    const rawText = res.text;
    const extracted = extractFareFromText(rawText);

    console.log('[OCR.space API] Raw:', rawText, '| Extracted:', extracted);

    // OCR.space does not return a per-reading confidence here, so a valid in-range parse is reported as high
    const conf = extracted !== null ? 99 : 0;

    return { extracted, conf, rawText, engine: 'ocrspace' };
  } catch (err: any) {
    const errorMsg = err?.response?.data?.message || err?.message || 'Unknown API Error';
    console.warn('[OCR.space unavailable] falling back to offline reader:', errorMsg);
    const fallback = await runTesseractFallback(imageData);
    return fallback.error ? { ...fallback, error: `${errorMsg} (offline fallback also failed)` } : fallback;
  }
};

// ─────────────────────────────────────────────────────────────
// MAIN SCAN PAGE COMPONENT
// ─────────────────────────────────────────────────────────────

export default function ScanPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { setMeterReading, setMeterWaitingMinutes } = useFareStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [mode, setMode] = useState<'idle' | 'photo' | 'live' | 'processing' | 'result'>('idle');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [ocrResult, setOcrResult] = useState<number | null>(null);
  const [confidence, setConfidence] = useState<number>(0);
  const [rawText, setRawText] = useState('');
  const [isManualConfirmed, setIsManualConfirmed] = useState(false);
  const [typedOnly, setTypedOnly] = useState(false); // passenger chose to type the reading, no photo
  const [manualValue, setManualValue] = useState('');
  const [waitingManual, setWaitingManual] = useState('');
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [workerReady, setWorkerReady] = useState(false);

  // Live Scan State — 3-consecutive-frame validation
  const [isScanningLive, setIsScanningLive] = useState(false);
  const ocrActiveRef = useRef(false);
  const frameResultsRef = useRef<number[]>([]); // rolling window of last N readings
  const REQUIRED_CONSECUTIVE_FRAMES = 3;
  const FRAME_TOLERANCE = 2; // ±₹2 agreement

  const [liveProgress, setLiveProgress] = useState(0);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  // Camera flash (torch) for low-light scanning, where the browser/device supports it
  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  // Live scanning: read frames on-device and latch only when 3 consecutive readings agree within ₹2
  useEffect(() => {
    if (mode !== 'live' || !isScanningLive) return;
    let cancelled = false;
    const tick = async () => {
      if (cancelled || ocrActiveRef.current || !cameraRef.current || cameraRef.current.videoWidth === 0) return;
      ocrActiveRef.current = true;
      try {
        const frame = preprocessFrame(cameraRef.current);
        const res = await runSevenSegment(frame);
        if (cancelled) return;
        if (res && res.extracted !== null) {
          const window = [...frameResultsRef.current, res.extracted].slice(-REQUIRED_CONSECUTIVE_FRAMES);
          frameResultsRef.current = window;
          setLiveProgress(window.length);
          if (window.length === REQUIRED_CONSECUTIVE_FRAMES && Math.max(...window) - Math.min(...window) <= FRAME_TOLERANCE) {
            setOcrResult(res.extracted);
            setConfidence(res.conf);
            setRawText(res.rawText);
            setMeterReading(res.extracted);
            setCapturedImage(frame);
            setIsScanningLive(false);
            stopCamera();
            setMode('result');
          }
        } else {
          frameResultsRef.current = [];
          setLiveProgress(0);
        }
      } finally {
        ocrActiveRef.current = false;
      }
    };
    const id = window.setInterval(tick, 500);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [mode, isScanningLive]);

  useEffect(() => {
    // Cloud API is always ready
    setWorkerReady(true);
  }, []);

  // ── Mode 1: Image Upload ──────────────────────────────────
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const rawDataUrl = ev.target?.result as string;
      setCapturedImage(rawDataUrl);
      setMode('result');
      setProcessing(true);
      setOcrError(null);
      setRawText('');

      let processed: string;
      try {
        processed = await preprocessImage(rawDataUrl);
      } catch (err: any) {
        // Stay on the result screen so the message is visible and the fare can be typed manually
        setOcrError(err?.message || UNSUPPORTED_IMAGE_MESSAGE);
        setMode('result');
        setProcessing(false);
        return;
      }
      const res = await runOCRSpace(processed);
      
      if (res.error) {
        setOcrError(res.error);
        setMode('idle'); 
      } else {
        setOcrResult(res.extracted);
        setConfidence(res.conf);
        setRawText(res.rawText);
        if (res.extracted !== null) setMeterReading(res.extracted);
        else setOcrError('Could not detect fare — try the manual input below or retake.');
        setMode('result');
      }
      setProcessing(false);
    };
    reader.onerror = () => {
      setOcrError('Failed to read file.');
      setMode('idle');
    };
    reader.readAsDataURL(file);
  };

  // ── Mode 2 & 3: Camera Setup ──────────────────────────────
  const startCamera = async (isLive: boolean) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;
      const caps = (stream.getVideoTracks()[0]?.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { torch?: boolean };
      setTorchSupported(!!caps.torch);
      setTorchOn(false);
      setLiveProgress(0);
      setMode(isLive ? 'live' : 'photo');
      if (isLive) {
        setIsScanningLive(true);
        frameResultsRef.current = [];
      }
    } catch {
      alert(t('common.error') + ': Camera permission denied');
    }
  };

  // Attach stream to video element once it renders
  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    const attachStream = () => {
      if ((mode === 'photo' || mode === 'live') && cameraRef.current && streamRef.current) {
        cameraRef.current.srcObject = streamRef.current;
        cameraRef.current.play().catch((e) => console.error('Video play failed:', e));
      } else if (mode === 'photo' || mode === 'live') {
        timeoutId = setTimeout(attachStream, 100);
      }
    };
    attachStream();
    return () => clearTimeout(timeoutId);
  }, [mode]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setTorchOn(false);
  }, []);

  // ── Mode 2: Photo Capture ─────────────────────────────────
  const capturePhoto = async () => {
    if (!cameraRef.current) return;
    const rawDataUrl = preprocessFrame(cameraRef.current);
    stopCamera();
    setCapturedImage(rawDataUrl);
    setMode('result');
    setProcessing(true);
    setOcrError(null);
    setRawText('');

    const res = await runOCRSpace(rawDataUrl);
    setOcrResult(res.extracted);
    setConfidence(res.conf);
    setRawText(res.rawText);
    if (res.extracted !== null) setMeterReading(res.extracted);
    else setOcrError('Could not detect fare — try the manual input below or retake.');
    setProcessing(false);
  };

  // ── Post-OCR ───────────────────────────────────────────────
  const handleManualConfirm = () => {
    const val = parseFloat(manualValue);
    if (!val || val < 0) return;
    setMeterReading(val);
    setOcrResult(val);
    setConfidence(99);
    setIsManualConfirmed(true);
    setOcrError(null);
  };

  const finalReading = isManualConfirmed ? parseFloat(manualValue) : ocrResult;
  const isLowConfidence = confidence < 60 || finalReading === null;

  const chooseOtherWay = (way: 'live' | 'upload' | 'type') => {
    if (way === 'live') startCamera(true);
    else if (way === 'upload') fileInputRef.current?.click();
    else {
      setTypedOnly(true);
      setOcrResult(null);
      setConfidence(0);
      setMode('result');
    }
  };

  const resetAll = () => {
    setMode('idle');
    setTypedOnly(false);
    setOcrError(null);
    setIsManualConfirmed(false);
    setManualValue('');
    setWaitingManual('');
    setMeterWaitingMinutes(null);
    setOcrResult(null);
    setRawText('');
    setConfidence(0);
  };

  return (
    <div className="space-y-5 max-w-xl mx-auto animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div>
        <FlowSteps step={2} />
        <h1 className="text-[28px] font-normal leading-tight mb-1 mt-4">{t('scan.title')}</h1>
        <p className="text-sm text-muted-foreground">
          {t('scan.subtitle')}
        </p>
      </div>

      <AnimatePresence mode="wait">
        {/* ─── IDLE MODE ─────────────────────────────────── */}
        {mode === 'idle' && (
          <motion.div key="idle" className="space-y-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {/* Main way: a photo of the meter */}
            <button onClick={() => startCamera(false)} className="card-dark w-full p-5 flex items-center gap-4 text-left active:scale-[0.98] transition-transform">
              <span className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center shrink-0">
                <Camera className="w-6 h-6" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-lg font-semibold text-primary">{t('scan.takePhoto')}</span>
                <span className="block text-xs text-white/60">{t('scan.photoHint')}</span>
              </span>
              <ChevronRight className="w-5 h-5 ml-auto text-white/50 shrink-0" aria-hidden="true" />
            </button>

            {/* Other ways */}
            <div className="card divide-y divide-line px-2">
              {([
                { way: 'live', icon: Video, label: t('scan.liveVideo') },
                { way: 'upload', icon: Upload, label: t('scan.uploadImage') },
                { way: 'type', icon: Keyboard, label: t('scan.typeReading') },
              ] as const).map((option) => (
                <button key={option.way} onClick={() => chooseOtherWay(option.way)} className="w-full flex items-center gap-3 px-3 min-h-14 text-left">
                  <span className="w-9 h-9 rounded-full bg-surface-2 flex items-center justify-center shrink-0">
                    <option.icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-medium">{option.label}</span>
                  <ChevronRight className="w-4 h-4 ml-auto text-muted-foreground" aria-hidden="true" />
                </button>
              ))}
            </div>

            <p className="text-xs text-muted-foreground flex gap-2">
              <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
              {t('scan.readerNote')}
            </p>

            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
          </motion.div>
        )}

        {/* ─── CAMERA MODES ──────────────────────────────── */}
        {mode === 'photo' && (
          <motion.div key="camera" className="card p-0 overflow-hidden bg-ink" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {/* The whole camera frame at its own shape, so the green box marks exactly the area that is read */}
            {/* Capped at 55% of the screen height so the buttons stay in view; the box hugs the video */}
            <div className="relative overflow-hidden w-fit mx-auto">
              <video ref={cameraRef} autoPlay playsInline muted className="block w-auto h-auto max-w-full max-h-[55vh]" />

              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div
                  className="border-4 border-success rounded-md"
                  style={{ width: '72%', height: '45%', boxShadow: '0 0 0 4000px rgba(0,0,0,0.55)' }}
                >
                  <div className="absolute top-2 left-2 text-success font-mono font-semibold text-xs bg-black/70 px-2 py-0.5 rounded">
                    Aim at the meter
                  </div>
                </div>
              </div>
            </div>

            {/* Buttons sit below the picture so they never cover the meter */}
            <div className="flex gap-3 p-3 bg-surface">
              <button onClick={() => { stopCamera(); setMode('idle'); }} className="btn-ghost flex-1">
                {t('common.cancel')}
              </button>
              {torchSupported && (
                <button onClick={toggleTorch} className="btn-ghost px-3" aria-pressed={torchOn}>
                  🔦 {torchOn ? 'Flash on' : 'Flash'}
                </button>
              )}
              <button onClick={capturePhoto} className="btn-dark flex-1">
                {t('scan.takePhoto')}
              </button>
            </div>
          </motion.div>
        )}

        {/* ─── LIVE SCAN MODE ──────────────────────────────── */}
        {mode === 'live' && (
          <motion.div key="live" className="space-y-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="relative w-full max-w-md mx-auto card overflow-hidden bg-ink aspect-[3/4] md:aspect-video flex items-center justify-center">
              <video ref={cameraRef} autoPlay playsInline className="w-full h-full object-cover" />
              <div className="absolute top-2 left-2 text-success font-mono font-semibold text-xs bg-black/70 px-2 py-0.5 rounded">
                Reading… {liveProgress}/{REQUIRED_CONSECUTIVE_FRAMES} matching frames
              </div>
              {torchSupported && (
                <button onClick={toggleTorch} className="absolute top-2 right-2 bg-surface rounded-full px-3 py-1.5 text-xs font-semibold" aria-pressed={torchOn}>
                  🔦 {torchOn ? 'Flash on' : 'Flash'}
                </button>
              )}
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-[28%] left-[14%] w-[72%] h-[45%] border-4 border-dashed border-primary/80 rounded-xl" />
              </div>
            </div>
            <div className="flex gap-4">
              <button onClick={resetAll} className="btn-ghost flex-1">
                {t('common.cancel')}
              </button>
              <button 
                onClick={async () => {
                  if (!cameraRef.current) return;
                  setOcrError(null);
                  setRawText('');
                  setMode('processing');
                  try {
                    const processedDataUrl = preprocessFrame(cameraRef.current);
                    const res = await runOCRSpace(processedDataUrl);
                    if (res.error) {
                      setOcrError(res.error);
                      setMode('live');
                    } else {
                      setOcrResult(res.extracted);
                      setConfidence(res.conf);
                      setRawText(res.rawText);
                      if (res.extracted !== null) setMeterReading(res.extracted);
                      setCapturedImage(processedDataUrl);
                      stopCamera();
                      setMode('result');
                    }
                  } catch (err) {
                    setOcrError('Failed to capture frame');
                    setMode('live');
                  }
                }}
                className="btn-dark flex-[2]"
              >
                <Camera className="w-5 h-5" /> {t('scan.title')}
              </button>
            </div>
          </motion.div>
        )}

        {/* ─── RESULT MODE ───────────────────────────────── */}
        {mode === 'result' && (
          <motion.div key="result" className="space-y-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {processing ? (
              <div className="card p-12 flex flex-col items-center text-center">
                <Zap className="w-12 h-12 text-primary animate-pulse mb-4" />
                <h2 className="text-2xl font-normal">{t('scan.scanning')}</h2>
                <p className="text-sm text-muted-foreground">Reading the digits…</p>
                <div className="mt-4 w-full bg-surface-2 rounded-full h-2 overflow-hidden">
                  <div className="bg-primary h-2 rounded-full animate-pulse w-3/4" />
                </div>
              </div>
            ) : (
              <div className="card p-5 sm:p-6">
                {!typedOnly && (<>
                <div className="flex justify-between items-center mb-4">
                  <span className="section-label mb-0">{t('scan.detectedValue')}</span>
                  <span className={`pill ${confidence >= 60 ? 'pill-green' : 'pill-red'}`}>
                    {t('scan.confidence')}: {Math.round(confidence)}%
                  </span>
                </div>

                <div className="bg-ink rounded-2xl p-6 flex justify-center mb-5 relative overflow-hidden">
                  <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[length:100%_4px] pointer-events-none" />
                  <span
                    className="font-mono text-5xl md:text-7xl font-semibold text-primary z-10"
                    style={{ fontFamily: 'JetBrains Mono, monospace' }}
                  >
                    {finalReading !== null ? finalReading.toFixed(2) : '---.-'}
                  </span>
                </div>

                {rawText && (
                  <div className="rounded-xl bg-surface-2 p-2 mb-4 font-mono text-xs text-muted-foreground overflow-x-auto">
                    Read: {rawText.trim() || '(empty)'}
                  </div>
                )}
                </>)}

                {ocrError && (
                  <div className="rounded-2xl bg-danger/10 p-3 mb-4">
                    <p className="text-danger text-sm">{ocrError}</p>
                  </div>
                )}

                {(isLowConfidence && !isManualConfirmed) && (
                  <div className="rounded-2xl bg-primary/35 p-4 mb-4">
                    <p className="font-medium mb-2 flex items-center gap-2">
                      <Info className="w-5 h-5" /> {typedOnly ? t('scan.typeReading') : t('scan.confirmManually')}
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        value={manualValue}
                        onChange={(e) => setManualValue(e.target.value)}
                        placeholder="Enter meter fare (₹)"
                        inputMode="decimal"
                        autoFocus={typedOnly}
                        className="field bg-surface"
                      />
                      <button onClick={handleManualConfirm} className="btn-dark w-20 shrink-0" aria-label={t('common.confirm')}>
                        <Check className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                )}

                {typedOnly && isManualConfirmed && finalReading !== null && (
                  <button onClick={() => setIsManualConfirmed(false)} className="w-full flex items-baseline justify-between mb-4 px-1 text-left" aria-label={t('common.edit')}>
                    <span className="section-label mb-0">{t('verification.actualFare')}</span>
                    <span className="text-3xl font-semibold">₹{finalReading.toFixed(2)}</span>
                  </button>
                )}

                <div className="rounded-2xl bg-surface-2 p-4 mb-4">
                  <p className="font-medium mb-2 flex items-center gap-2">
                    <Clock className="w-4 h-4" /> Waiting time during the ride
                  </p>
                  <div className="flex gap-2 items-center">
                    <input
                      type="number"
                      value={waitingManual}
                      onChange={(e) => {
                        setWaitingManual(e.target.value);
                        const minutes = parseFloat(e.target.value);
                        setMeterWaitingMinutes(Number.isFinite(minutes) && minutes >= 0 ? minutes : null);
                      }}
                      placeholder="Minutes waited (0)"
                      min="0"
                      max="120"
                      className="field bg-surface flex-1"
                    />
                    <span className="text-sm text-muted-foreground">min</span>
                  </div>
                  {waitingManual && parseFloat(waitingManual) > 0 && (
                    <p className="text-xs text-success mt-1">
                      ₹{waitingChargeFor(parseFloat(waitingManual))} waiting charge will be added to the expected fare
                    </p>
                  )}
                </div>

                <div className="flex gap-3 pt-2">
                  <button onClick={resetAll} className="btn-ghost flex-1">
                    {typedOnly ? t('common.back') : t('scan.retake')}
                  </button>
                  {finalReading !== null && (
                    <button
                      onClick={() => router.push('/fare/verify')}
                      className="btn-dark flex-1"
                    >
                      {t('flow.result')} <ChevronRight className="w-5 h-5" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
