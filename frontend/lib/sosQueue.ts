// SOS alerts that could not be sent (no internet) wait here and are sent when the network returns.
// Each alert has a clientId, so a retry never creates a second alert on the server.
import { sosApi, type ApiError } from './api';

export type SosPayload = Parameters<typeof sosApi.send>[0] & { clientId: string };

const KEY = 'autofair-sos-queue';

const read = (): SosPayload[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
};
const write = (items: SosPayload[]) => localStorage.setItem(KEY, JSON.stringify(items));

export const queueSos = (payload: SosPayload) => write([...read(), payload]);

export const pendingSosCount = () => read().length;

let flushing = false;

/** Try to send every queued alert. Returns how many were delivered. */
export const flushSosQueue = async () => {
  if (flushing) return 0;
  flushing = true;
  let sent = 0;
  try {
    for (const item of read()) {
      try {
        await sosApi.send(item);
        sent++;
      } catch (err) {
        const e = err as ApiError;
        // Still offline, or signed out: keep the rest for the next try (or the next login)
        if (e.offline || e.status === 401) break;
        // Any other rejection (invalid data): drop it, retrying cannot help
      }
      write(read().filter((q) => q.clientId !== item.clientId));
    }
  } finally {
    flushing = false;
  }
  return sent;
};
