// The app's own Android code (android/.../AutoFairNativePlugin.java). On the website nothing here runs.
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';

/** Why the app was opened: SOS gesture, a ride prompt, or a home-screen widget button */
export type AppAction = { action: 'sos' | 'start' | 'end' | 'plate' | 'fare'; source?: string };

export interface AutoFairNativePlugin {
  /** Reads the text in a JPEG (base64, no data: prefix) with ML Kit on the phone. */
  readText(options: { image: string; rotation?: number }): Promise<{ text: string; lines: string[] }>;
  /** Texts a message straight to these numbers (asks for the SMS permission the first time). */
  sendSms(options: { numbers: string[]; message: string }): Promise<void>;
  /** Starts the background ride tracker (ongoing notification, GPS uploads, SOS gestures). */
  startRide(options: { tripId: string; apiBase: string; token: string | null; gestures: boolean }): Promise<void>;
  stopRide(): Promise<{ distanceKm: number }>;
  rideState(): Promise<{ active: boolean; tripId: string | null; distanceKm: number }>;
  /** Where auto-detect last saw the passenger get into a vehicle */
  detectedStart(): Promise<{ lat?: number; lng?: number; at?: number }>;
  /** "In an auto?" / "Ride over?" prompts. Resolves with whether it ended up on (permission can be refused). */
  setAutoDetect(options: { enabled: boolean }): Promise<{ enabled: boolean }>;
  getAutoDetect(): Promise<{ enabled: boolean }>;
  addListener(event: 'appAction', fn: (e: AppAction) => void): Promise<PluginListenerHandle>;
  addListener(event: 'rideStopped', fn: (e: { reason: string }) => void): Promise<PluginListenerHandle>;
}

export const AutoFairNative = registerPlugin<AutoFairNativePlugin>('AutoFairNative');
