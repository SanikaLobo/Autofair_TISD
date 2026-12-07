'use client';

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FileText, Upload, Camera, MapPin, X } from 'lucide-react';
import { complaintApi } from '@/lib/api';
import { useFareStore, useAuthStore } from '@/store';
import { useToast } from '@/components/shared/Toast';
import { useRouter } from 'next/navigation';
import { normalizeImageFile, UNSUPPORTED_IMAGE_MESSAGE } from '@/lib/imageUtils';
import { useTranslation } from 'react-i18next';
import { getVerdict, expectedFareFor } from '@/lib/fare';
import { VoiceButton } from '@/components/shared/VoiceButton';
import { toEnglish } from '@/lib/voice';

const CATEGORIES = [
  'rudeBehavior', 'verbalAbuse', 'harassment', 'refusalToGo',
  'unsafeDriving', 'routeManipulation', 'overcharging',
  'physicalThreat', 'badAttitude', 'other',
] as const;

type Category = typeof CATEGORIES[number];
type EvidenceLabel = 'Meter Reading' | 'Auto Plate' | 'Other Evidence';

export default function NewComplaintPage() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuthStore();
  const { estimatedFare: estimateOnly, fareInput, meterWaitingMinutes, meterReading, pickupAddress, dropoffAddress, distance, ridePlate } = useFareStore();
  const estimatedFare = expectedFareFor(estimateOnly, fareInput, meterWaitingMinutes);
  const waitingMinutes = meterWaitingMinutes ?? fareInput?.waitingMinutes;

  const [type, setType] = useState<'fare' | 'misconduct'>('fare');
  const [categories, setCategories] = useState<Category[]>([]);
  const [autoPlate, setAutoPlate] = useState(ridePlate); // the auto checked before the ride
  const [description, setDescription] = useState('');
  
  // Evidence States
  const [images, setImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [imageLabels, setImageLabels] = useState<EvidenceLabel[]>([]);
  
  // Camera States
  const [showCamera, setShowCamera] = useState(false);
  const cameraRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [locationCaptured, setLocationCaptured] = useState(false);
  const [gpsLocation, setGpsLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const verdictResult = estimatedFare && meterReading ? getVerdict(estimatedFare, meterReading) : null;

  // Attach camera stream to video element once it renders into DOM
  useEffect(() => {
    if (showCamera && cameraRef.current && streamRef.current) {
      cameraRef.current.srcObject = streamRef.current;
    }
  }, [showCamera]);

  if (!user) return null;

  // --- CAMERA LOGIC ---
  const startCamera = async () => {
    if (images.length >= 3) {
      toast.error('Maximum 3 items of evidence allowed', '');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      streamRef.current = stream;
      setShowCamera(true);
    } catch (err) {
      toast.error('Camera Error', 'Could not access camera. Please allow camera permission.');
    }
  };


  const stopCamera = () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    setShowCamera(false);
  };

  const capturePhoto = () => {
    if (!cameraRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = cameraRef.current.videoWidth;
    canvas.height = cameraRef.current.videoHeight;
    canvas.getContext('2d')?.drawImage(cameraRef.current, 0, 0);
    
    const dataUrl = canvas.toDataURL('image/jpeg');
    fetch(dataUrl)
      .then(res => res.blob())
      .then(blob => {
        const file = new File([blob], `evidence_${Date.now()}.jpg`, { type: 'image/jpeg' });
        addEvidence(file, dataUrl);
      });
    stopCamera();
  };

  // --- EVIDENCE LOGIC ---
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const original = input.files?.[0];
    if (!original) return;
    if (images.length >= 3) {
      toast.error('Maximum 3 items of evidence allowed', '');
      input.value = '';
      return;
    }
    try {
      // Convert WebP/AVIF/GIF/etc. to JPEG so the server always receives a supported format
      const file = await normalizeImageFile(original);
      const reader = new FileReader();
      reader.onload = (prev) => {
        addEvidence(file, prev.target?.result as string);
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      toast.error('Unsupported image', err?.message || UNSUPPORTED_IMAGE_MESSAGE);
    } finally {
      input.value = '';
    }
  };

  const addEvidence = (file: File, preview: string) => {
    setImages([...images, file]);
    setImagePreviews([...imagePreviews, preview]);
    
    // Auto-label based on previous turn
    let label: EvidenceLabel = 'Other Evidence';
    if (images.length === 0) label = 'Meter Reading';
    else if (images.length === 1) label = 'Auto Plate';
    setImageLabels([...imageLabels, label]);
  };

  const removeEvidence = (i: number) => {
    setImages(images.filter((_, j) => i !== j));
    setImagePreviews(imagePreviews.filter((_, j) => i !== j));
    setImageLabels(imageLabels.filter((_, j) => i !== j));
  };

  const toggleCategory = (cat: Category) => {
    if (categories.includes(cat)) {
      setCategories(categories.filter(c => c !== cat));
    } else {
      setCategories([...categories, cat]);
    }
  };

  const captureLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Error', 'Geolocation not supported');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationCaptured(true);
        toast.success('Location Captured', '');
      },
      () => {
        toast.error('Error', 'Could not get location');
      }
    );
  };

  const handleSubmit = async () => {
    const newErrors: Record<string, string> = {};
    if (categories.length === 0) newErrors.categories = 'Please select at least one category';
    if (!autoPlate) newErrors.autoPlate = 'Auto plate number is required';
    if (!description) newErrors.description = 'Please provide details';
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      toast.error('Missing Fields', 'Please complete the form');
      return;
    }

    setIsLoading(true);
    try {
      const formData = new FormData();
      formData.append('type', type);
      formData.append('categories', JSON.stringify(categories));
      formData.append('autoPlate', autoPlate);
      formData.append('description', description);
      // Spoken or typed in Hindi/Marathi: send an English copy for the RTO too
      const descriptionEn = await toEnglish(description, i18n.language.slice(0, 2));
      if (descriptionEn) formData.append('descriptionEn', descriptionEn);
      if (gpsLocation) formData.append('location', JSON.stringify(gpsLocation));
      // The server recomputes the verdict, difference and priority from these two fares
      if (estimatedFare) formData.append('expectedFare', estimatedFare.toString());
      if (meterReading) formData.append('actualFare', meterReading.toString());
      if (waitingMinutes) formData.append('waitingMinutes', waitingMinutes.toString());
      if (pickupAddress || dropoffAddress) {
        formData.append('route', JSON.stringify({ pickup: pickupAddress, dropoff: dropoffAddress, distance: distance ?? undefined }));
      }
      
      let meterImageFound = false;
      images.forEach((img, i) => {
        if (imageLabels[i] === 'Meter Reading' && !meterImageFound) {
          formData.append('meterImage', img);
          meterImageFound = true;
        } else {
          formData.append('images', img);
        }
        formData.append('labels', imageLabels[i]);
      });

      const data = await complaintApi.create(formData);
      if (data.success) {
        toast.success('Complaint Filed', 'Our team will review it shortly.');
        router.push('/complaints');
      }
    } catch (err: any) {
      toast.error('Error', err.message || 'Failed to submit');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-[28px] font-normal leading-tight mb-1">{t('complaint.title')}</h1>
      </div>

      {/* Step 1: Evidence */}
      <div className="card p-6">
        <h2 className="section-label mb-4">1. Attach Evidence</h2>
        
        <div className="grid grid-cols-2 gap-4 mb-6">
          <button onClick={startCamera} className="btn-primary h-24 flex-col bg-warning text-foreground border-line shadow-soft">
            <Camera className="w-8 h-8" />
            <span className="text-xs font-semibold uppercase mt-2">{t('scan.takePhoto')}</span>
          </button>
          <button onClick={() => fileInputRef.current?.click()} className="btn-ghost h-24 flex-col border-line shadow-soft">
            <Upload className="w-8 h-8" />
            <span className="text-xs font-semibold uppercase mt-2">{t('scan.uploadImage')}</span>
          </button>
          <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileUpload} />
        </div>

        {/* Evidence Preview */}
        <div className="space-y-3">
          {imagePreviews.map((prev, i) => (
            <div key={i} className="flex items-center gap-4 p-3 border border-line rounded-xl bg-surface-2 relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- local data URL preview; next/image cannot optimise it */}
              <img src={prev} alt={`Evidence ${i + 1}: ${imageLabels[i]}`} className="w-16 h-16 object-cover border border-line rounded-xl" />
              <div className="flex-1">
                <select 
                  value={imageLabels[i]} 
                  onChange={(e) => {
                    const newLabels = [...imageLabels];
                    newLabels[i] = e.target.value as EvidenceLabel;
                    setImageLabels(newLabels);
                  }}
                  className="bg-transparent font-semibold uppercase text-xs focus:outline-none"
                >
                  <option>Meter Reading</option>
                  <option>Auto Plate</option>
                  <option>Other Evidence</option>
                </select>
              </div>
              <button onClick={() => removeEvidence(i)} className="text-danger p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Step 2: Details */}
      <div className="card p-6">
        <h2 className="section-label mb-4">2. View Details</h2>

        <div className="space-y-6">
          {/* Complaint Type */}
          <div>
            <p className="section-label">{t('complaint.type')}</p>
            <div className="flex gap-4">
              {(['fare', 'misconduct'] as const).map((t_) => (
                <button
                  key={t_}
                  onClick={() => setType(t_)}
                  className={`flex-1 py-3 border border-line rounded-xl font-semibold uppercase transition-all ${
                    type === t_ ? 'bg-ink text-white shadow-none' : 'bg-surface hover:bg-surface-2 shadow-soft'
                  }`}
                >
                  {t_ === 'fare' ? 'Fare Dispute' : 'Misconduct'}
                </button>
              ))}
            </div>
          </div>

          {verdictResult && (
            <div className={`${verdictResult.isOvercharged ? 'bg-danger' : 'bg-success'} text-white p-4 rounded-2xl`}>
              <p className="font-semibold uppercase mb-2">
                {t(`verification.${verdictResult.verdict === 'fair' ? 'fair' : 
                   verdictResult.verdict === 'slightly_high' ? 'slightlyHigh' : 
                   verdictResult.verdict === 'suspicious' ? 'suspicious' : 'overcharged'}`)}
              </p>
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs font-semibold opacity-80">{t('verification.expectedFare')}</p><p className="font-display text-2xl font-semibold">₹{estimatedFare}</p></div>
                <div><p className="text-xs font-semibold opacity-80">{t('verification.actualFare')}</p><p className="font-display text-2xl font-semibold">₹{meterReading}</p></div>
              </div>
            </div>
          )}

          <div>
            <p className="section-label">{t('complaint.type')} *</p>
            {errors.categories && <p className="text-xs font-semibold text-danger mb-2">{errors.categories}</p>}
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => toggleCategory(cat)}
                  aria-pressed={categories.includes(cat)}
                  className={`min-h-11 px-3 py-2 text-xs font-semibold uppercase border border-line rounded-xl transition-all ${
                    categories.includes(cat) ? 'bg-primary text-black' : 'bg-white hover:bg-surface-2'
                  }`}
                >
                  {t(`complaint.categories.${cat}`)}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <label className="section-label">Auto Rickshaw Number *</label>
            <input 
              value={autoPlate}
              onChange={(e) => setAutoPlate(e.target.value.toUpperCase())}
              placeholder="e.g. MH 02 AB 1234"
              className={`field ${errors.autoPlate ? 'border-danger' : ''}`}
            />
          </div>

          <div className="space-y-1">
            <label className="section-label">Describe Incident *</label>
            <div className="relative">
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={`field min-h-[120px] py-3 pr-14 ${errors.description ? 'border-danger' : ''}`}
                placeholder="Describe what happened..."
              />
              <VoiceButton onText={(x) => setDescription((d) => (d ? `${d} ${x}` : x))} />
            </div>
          </div>

          <div>
            <button 
              onClick={captureLocation}
              className={`w-full py-3 border border-line rounded-xl font-semibold uppercase flex items-center justify-center gap-2 transition-all ${
                locationCaptured ? 'bg-success text-black' : 'bg-white hover:bg-surface-2'
              }`}
            >
              <MapPin className="w-5 h-5" />
              {locationCaptured ? 'Location Captured' : 'Attach Current Location'}
            </button>
          </div>
        </div>
      </div>

      <button 
        onClick={handleSubmit}
        disabled={isLoading}
        className="btn-primary w-full h-16 text-xl shadow-soft"
      >
        <FileText className="w-6 h-6 mr-2" />
        {isLoading ? t('complaint.submitting') : 'SUBMIT COMPLAINT'}
      </button>

      {/* Camera Modal */}
      <AnimatePresence>
        {showCamera && (
          <div className="fixed inset-0 z-[100] bg-ink flex flex-col">
            <div className="flex-1 relative flex items-center justify-center">
              <video ref={cameraRef} autoPlay playsInline className="w-full h-full object-cover" />
              <button onClick={stopCamera} className="absolute top-4 right-4 p-2 bg-white/20 rounded-full">
                <X className="w-6 h-6 text-white" />
              </button>
            </div>
            <div className="p-8 bg-ink flex justify-center">
              <button 
                onClick={capturePhoto}
                className="w-20 h-20 bg-white rounded-full border-[6px] border-white/30 flex items-center justify-center"
              >
                <div className="w-14 h-14 bg-danger rounded-full" />
              </button>
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
