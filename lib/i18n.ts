import { useSyncExternalStore } from 'react';
import ne from './ne.json';

export type Lang = 'en' | 'ne';
/** Translate a label (English text is the key) and fill {0}, {1}… Also localises digits, so numbers go through it too. */
export type Translate = (text: string | number, ...args: (string | number)[]) => string;

// Case-insensitive: source data mixes "Child mortality" / "Child Mortality", "KHOTANG" etc.
const dictionary = new Map(Object.entries(ne).map(([key, value]) => [key.toLowerCase(), value]));

const fill = (text: string, args: (string | number)[]) =>
  text.replace(/\{(\d)\}/g, (_, index) => String(args[Number(index)] ?? ''));

const toNepaliDigits = (text: string) => text.replace(/\d/g, (digit) => '०१२३४५६७८९'[Number(digit)]);

const lookup = (text: string) => dictionary.get(text.toLowerCase());

function translateName(text: string): string {
  // Composite place names: "Belaka Municipality · Ward 3"
  return text
    .split(' · ')
    .map((part) => {
      const ward = /^Ward (\d+)$/.exec(part);
      return ward ? fill(lookup('Ward {0}')!, [ward[1]]) : lookup(part) ?? part;
    })
    .join(' · ');
}

// Module-level so each language's function is referentially stable in hook deps.
export const translators: Record<Lang, Translate> = {
  en: (text, ...args) => fill(String(text), args),
  ne: (text, ...args) => toNepaliDigits(fill(lookup(String(text)) ?? translateName(String(text)), args)),
};

let current: Lang | undefined;
const listeners = new Set<() => void>();

// Storage throws when blocked (e.g. embedded in a third-party iframe); the toggle must still work.
function getLang(): Lang {
  if (!current) {
    try {
      current = localStorage.getItem('lang') === 'ne' ? 'ne' : 'en';
    } catch {
      current = 'en';
    }
  }
  return current;
}

export function setLang(lang: Lang) {
  current = lang;
  try {
    localStorage.setItem('lang', lang);
  } catch {}
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, () => 'en');
}

export function useT(): Translate {
  return translators[useLang()];
}
