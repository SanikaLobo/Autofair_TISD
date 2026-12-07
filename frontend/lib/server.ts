// Which AutoFair server the app talks to.
// The demo APK can connect to a laptop running the backend + command center on the same Wi-Fi/hotspot:
// the passenger (or presenter) types the laptop's address once in Account. Without one, the demo app
// runs on its built-in sample data.
const KEY = 'autofair-server';
const BUILT_IN = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';

export const savedServer = (): string => {
  try { return typeof window === 'undefined' ? '' : localStorage.getItem(KEY) || ''; } catch { return ''; }
};

/** "192.168.1.5", "192.168.1.5:5001" or a full URL → the API base, e.g. http://192.168.1.5:5001/api */
export const toApiBase = (addr: string) => {
  const a = addr.trim().replace(/\/+$/, '');
  if (!a) return BUILT_IN;
  if (/^https?:\/\//.test(a)) return a.endsWith('/api') ? a : `${a}/api`;
  return `http://${a.includes(':') ? a : `${a}:5001`}/api`;
};

export const apiBase = () => toApiBase(savedServer());
export const hasServer = () => !!savedServer();

export const setSavedServer = (addr: string) => {
  try { addr ? localStorage.setItem(KEY, addr.trim()) : localStorage.removeItem(KEY); } catch {}
};

/** Is there an AutoFair server at this address? (GET /health, 4 s) */
export async function checkServer(addr: string): Promise<boolean> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  try {
    const res = await fetch(toApiBase(addr).replace(/\/api$/, '/health'), { signal: ctrl.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
