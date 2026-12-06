// Native (Capacitor) setup for the Android/iOS app. On the website every function here does nothing.
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SecureStoragePlugin } from 'capacitor-secure-storage-plugin';
import { setTokenStorage } from './authToken';

export const isNative = () => Capacitor.isNativePlatform();

const TOKEN_KEY = 'autofair_token';

let started = false;

/** Call once at startup, before the saved login is loaded. */
export const setupNative = async () => {
  if (started || !isNative()) return;
  started = true;

  // Login token lives in Android Keystore / iOS Keychain backed storage, never in localStorage
  setTokenStorage({
    // get() rejects when the key does not exist yet, which just means "not signed in"
    get: () => SecureStoragePlugin.get({ key: TOKEN_KEY }).then((r) => r.value, () => null),
    set: (token) => SecureStoragePlugin.set({ key: TOKEN_KEY, value: token }).then(() => {}),
    remove: () => SecureStoragePlugin.remove({ key: TOKEN_KEY }).then(() => {}, () => {}),
  });

  // Dark icons on the white header
  StatusBar.setStyle({ style: Style.Light }).catch(() => {});

  // Android back button: go back in the app, and close it from the first screen
  App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back();
    else App.exitApp();
  });
};

