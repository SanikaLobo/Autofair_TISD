import type { CapacitorConfig } from '@capacitor/cli';

// CAP_DEV=true is for emulator/LAN testing against a local http backend (http://10.0.2.2:5001).
// The app itself is served from https://localhost, so the WebView must allow http API calls
// (mixed content). Release builds are synced without CAP_DEV and use an https API only.
const dev = process.env.CAP_DEV === 'true';

const config: CapacitorConfig = {
  appId: 'com.autofair.mumbai',
  appName: 'AutoFair',
  webDir: 'out',
  android: {
    allowMixedContent: dev,
    webContentsDebuggingEnabled: dev,
  },
  plugins: {
    // Phone (SMS OTP) sign-in runs natively; the app only needs the resulting ID token
    FirebaseAuthentication: {
      skipNativeAuth: false,
      providers: ['phone'],
    },
    SplashScreen: {
      launchShowDuration: 800,
      backgroundColor: '#F3EFEA',
      showSpinner: false,
    },
  },
};

export default config;
