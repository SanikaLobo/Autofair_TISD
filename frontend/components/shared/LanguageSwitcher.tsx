'use client';

import React from 'react';
import { useTranslation } from 'react-i18next';

const LANGUAGES = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'hi', label: 'Hindi', native: 'हिंदी' },
  { code: 'mr', label: 'Marathi', native: 'मराठी' },
];

export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const [mounted, setMounted] = React.useState(false);
  
  React.useEffect(() => {
    setMounted(true);
  }, []);

  const current = i18n.language;

  const switchLanguage = (code: string) => {
    i18n.changeLanguage(code);
    localStorage.setItem('autofair-language', code);
    document.documentElement.setAttribute('lang', code);
    
    // Save to DB (non-blocking)
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || '/api';
    const rootUrl = baseUrl.replace(/\/api$/, '');
    fetch(`${rootUrl}/api/users/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: code }),
    }).catch(() => {}); // silent fail is OK
  };

  if (!mounted) {
    return <div className="h-[34px] w-[200px] bg-white border-2 border-black rounded-md" />;
  }

  return (
    <div className="flex gap-1 border-2 border-black rounded-md p-0.5 bg-white shadow-neo-sm">
      {LANGUAGES.map(lang => (
        <button
          key={lang.code}
          onClick={() => switchLanguage(lang.code)}
          className={`px-3 py-1 text-xs font-black uppercase transition-all rounded-sm ${
            current === lang.code 
              ? 'bg-primary text-black border-[1.5px] border-black translate-x-[1px] translate-y-[1px] shadow-none' 
              : 'bg-transparent text-muted-foreground border-[1.5px] border-transparent hover:bg-surface-2'
          }`}
        >
          {lang.native}
        </button>
      ))}
    </div>
  );
}
