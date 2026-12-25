'use client';

import { useEffect } from 'react';
import { Lang, setLang, useLang, useT } from '@/lib/i18n';

const options: { value: Lang; label: string }[] = [
  { value: 'en', label: 'EN' },
  { value: 'ne', label: 'नेपाली' },
];

export function LanguageToggle({ pageTitle }: { pageTitle: string }) {
  const lang = useLang();
  const t = useT();

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t(pageTitle);
  }, [lang, pageTitle, t]);

  return (
    <div
      role="group"
      aria-label={t('Language')}
      className="inline-flex shrink-0 rounded-full border border-slate-200 bg-white p-1 shadow-sm"
    >
      {options.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          lang={value}
          aria-pressed={lang === value}
          onClick={() => setLang(value)}
          className={`flex h-8 min-w-11 items-center justify-center rounded-full px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 sm:text-sm ${
            lang === value ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
