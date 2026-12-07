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
    return <div className={`${compact ? 'h-11 w-[118px]' : 'h-12 w-full'} rounded-full bg-surface`} />;
  }

  return (
    <div className={`flex items-center gap-0.5 rounded-full bg-surface p-1 ${compact ? 'h-11' : 'h-12'}`} role="group" aria-label="Language">
      {LANGUAGES.map(lang => (
        <button
          key={lang.code}
          onClick={() => switchLanguage(lang.code)}
          aria-pressed={current === lang.code}
          aria-label={lang.name}
          lang={lang.code}
          className={`${compact ? 'min-w-9 h-9 px-2 text-sm' : 'h-10 px-4 text-sm flex-1'} rounded-full font-semibold transition-colors ${
            current === lang.code ? 'bg-ink text-white' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {compact ? lang.short : lang.native}
        </button>
      ))}
    </div>
  );
}
