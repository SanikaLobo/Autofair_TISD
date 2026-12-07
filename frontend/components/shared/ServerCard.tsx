'use client';

// Account → Command center: connect the app to the laptop running the AutoFair server, so SOS alerts,
// reports and rides show up live in the command center. Without it the app runs on sample data.
import React, { useEffect, useState } from 'react';
import { Check, Loader2, MonitorSmartphone } from '@/components/icons';
import { useTranslation } from 'react-i18next';
import { checkServer, savedServer, setSavedServer, toApiBase } from '@/lib/server';
import { setApiBase } from '@/lib/api';
import { clearToken } from '@/lib/authToken';
import { useAuthStore } from '@/store';
import { useRouter } from 'next/navigation';

export function ServerCard() {
  const { t } = useTranslation();
  const router = useRouter();
  const { logout } = useAuthStore();
  const [addr, setAddr] = useState('');
  const [state, setState] = useState<'idle' | 'checking' | 'ok' | 'fail'>('idle');

  useEffect(() => {
    const saved = savedServer();
    setAddr(saved);
    if (saved) checkServer(saved).then((ok) => setState(ok ? 'ok' : 'fail'));
  }, []);

  const connect = async () => {
    setState('checking');
    const ok = await checkServer(addr);
    setState(ok ? 'ok' : 'fail');
    if (!ok) return;
    if (addr.trim() === savedServer()) return;
    setSavedServer(addr);
    setApiBase(toApiBase(addr));
    // A new server means a new account there: sign in again
    await clearToken();
    logout();
    router.replace('/login/user');
  };

  const disconnect = async () => {
    setSavedServer('');
    setApiBase(toApiBase(''));
    setAddr('');
    setState('idle');
    await clearToken();
    logout();
    router.replace('/login/user');
  };

  return (
    <div className="card p-6 space-y-3">
      <div className="flex items-center gap-2">
        <MonitorSmartphone className="w-5 h-5 text-muted-foreground" aria-hidden="true" />
        <h3 className="section-label mb-0">{t('server.title')}</h3>
      </div>
      <p className="text-sm text-muted-foreground">{state === 'ok' ? t('server.connected') : t('server.hint')}</p>
      <div className="flex gap-2">
        <input value={addr} onChange={(e) => { setAddr(e.target.value); setState('idle'); }} inputMode="url" placeholder="192.168.1.5"
          className="field flex-1" aria-label={t('server.address')} />
        <button onClick={connect} disabled={!addr.trim() || state === 'checking'} className="btn-dark h-12 px-5 shrink-0">
          {state === 'checking' ? <Loader2 className="w-5 h-5 animate-spin" /> : state === 'ok' ? <Check className="w-5 h-5" /> : t('server.connect')}
        </button>
      </div>
      {state === 'fail' && <p className="text-sm text-danger">{t('server.failed')}</p>}
      {savedServer() && <button onClick={disconnect} className="text-sm font-semibold underline underline-offset-4">{t('server.disconnect')}</button>}
    </div>
  );
}
