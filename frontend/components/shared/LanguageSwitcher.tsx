'use client';

import React from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/store';
import { userApi } from '@/lib/api';

const LANGUAGES = [
  { code: 'en', native: 'English', short: 'EN', name: 'English' },
  { code: 'hi', native: 'हिंदी', short: 'हि', name: 'Hindi' },
  { code: 'mr', native: 'मराठी', short: 'म', name: 'Marathi' },
];

/** `compact` shows one-letter labels with full-size touch targets, for the phone header. */
export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { i18n } = useTranslation();
  const { user } = useAuthStore();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const current = i18n.language?.split('-')[0];

  const switchLanguage = (code: string) => {
    i18n.changeLanguage(code);
    localStorage.setItem('autofair-language', code);
    document.documentElement.setAttribute('lang', code);
    // Remember it on the account too (best effort; the app works without it)
    if (user) userApi.updateProfile({ language: code }).catch(() => {});
  };

  if (!mounted) {
    return <div className={`${compact ? 'h-11 w-[132px]' : 'h-[34px] w-[200px]'} bg-white border-2 border-black rounded-md`} />;
  }

  return (
    <div className="flex gap-1 border-2 border-black rounded-md p-0.5 bg-white shadow-neo-sm" role="group" aria-label="Language">
      {LANGUAGES.map(lang => (
        <button
          key={lang.code}
          onClick={() => switchLanguage(lang.code)}
          aria-pressed={current === lang.code}
          aria-label={lang.name}
          lang={lang.code}
          className={`${compact ? 'min-w-10 h-10 px-2 text-sm' : 'px-3 py-1 text-xs'} font-black uppercase transition-all rounded-sm ${
            current === lang.code
              ? 'bg-primary text-black border-[1.5px] border-black translate-x-[1px] translate-y-[1px] shadow-none'
              : 'bg-transparent text-muted-foreground border-[1.5px] border-transparent hover:bg-surface-2'
          }`}
        >
          {compact ? lang.short : lang.native}
        </button>
      ))}
    </div>
  );
}
