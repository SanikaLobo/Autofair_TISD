// The app's own Android code (android/.../AutoFairNativePlugin.java). On the website nothing here runs.
import { registerPlugin } from '@capacitor/core';

export interface AutoFairNativePlugin {
  /** Texts a message straight to these numbers (asks for the SMS permission the first time). */
  sendSms(options: { numbers: string[]; message: string }): Promise<void>;
}

export const AutoFairNative = registerPlugin<AutoFairNativePlugin>('AutoFairNative');
