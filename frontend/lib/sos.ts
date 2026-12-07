// Sending an SOS: alert the RTO admins, mark the ride and text every emergency contact
// the location plus a live ride link. Used by the SOS button and the shake / power-button trigger.
import { sosApi, type ApiError } from './api';
import { queueSos, type SosPayload } from './sosQueue';
import { quickFix } from './location';
import { tripApi } from './trip';
import { AutoFairNative } from './autofairNative';
import { isNative } from './native';
import { Device } from '@capacitor/device';

interface Person { name: string; emergencyContacts?: Array<{ name: string; phone: string }> }

export async function fireSos(user: Person, reason?: string): Promise<{ offline: boolean; texted: number }> {
  const fix = await quickFix();
  if (!fix) throw Object.assign(new Error('No location'), { code: 1 });
  const [lat, lng] = fix.position;

  let batteryPercent: number | undefined;
  try {
    const info = await Device.getBatteryInfo(); // the phone's real battery level (also works in the app's web view)
    if (info.batteryLevel != null && info.batteryLevel >= 0) batteryPercent = Math.round(info.batteryLevel * 100);
  } catch {}
  if (batteryPercent == null) {
    try {
      const b = await (navigator as any).getBattery?.();
      if (b) batteryPercent = Math.round(b.level * 100);
    } catch {}
  }

  const payload: SosPayload = { clientId: crypto.randomUUID(), location: { lat, lng, accuracy: fix.accuracy }, batteryPercent, reason };

  let offline = false;
  let shareUrl = '';
  try {
    await sosApi.send(payload);
    shareUrl = (await tripApi.start({ sos: true, startedBy: 'sos' }).catch(() => null))?.shareUrl || '';
  } catch (err) {
    if (!(err as ApiError).offline) throw err;
    offline = true; // sent automatically when the connection returns
    queueSos(payload);
  }

  const numbers = (user.emergencyContacts || []).map((c) => `+91${c.phone.replace(/\D/g, '').slice(-10)}`);
  if (numbers.length) {
    const message = `SOS from ${user.name} (AutoFair): I need help. Location: https://maps.google.com/?q=${lat},${lng}`
      + (shareUrl ? ` Live: ${shareUrl}` : '');
    if (isNative()) {
      // A real SMS needs no mobile data; fall back to the SMS app if permission is refused
      await AutoFairNative.sendSms({ numbers, message }).catch(() => openSmsApp(numbers, message));
    } else {
      openSmsApp(numbers, message);
    }
  }
  return { offline, texted: numbers.length };
}

const openSmsApp = (numbers: string[], message: string) =>
  window.open(`sms:${numbers.join(',')}?body=${encodeURIComponent(message)}`, '_blank');
