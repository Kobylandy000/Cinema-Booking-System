import { createElement, createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { kk } from '@/i18n/kk';
import { ru } from '@/i18n/ru';

/**
 * Site translations: English (the source text), Russian, Kazakh.
 *
 * How it works: the English text itself is the key, e.g. t('Choose your tickets').
 * ru.ts / kk.ts map that English text to the translation. A missing translation falls back
 * to English, so the site never shows an empty label.
 * Placeholders: t('{n} seats left', { n: 5 }). Plurals: tp(5, '{n} seat', '{n} seats').
 */
export type Lang = 'en' | 'ru' | 'kk';
export type Dictionary = Record<string, string | string[]>;

export const LANGS: { code: Lang; short: string; name: string; locale: string }[] = [
  { code: 'kk', short: 'ҚАЗ', name: 'Қазақша', locale: 'kk-KZ' },
  { code: 'ru', short: 'РУС', name: 'Русский', locale: 'ru-RU' },
  { code: 'en', short: 'ENG', name: 'English', locale: 'en-GB' },
];
const DICTS: Record<Lang, Dictionary> = {
  en: {

    "Late screening warning":
      "Minors are admitted to 18+ films and screenings that end after 22:00 only when accompanied by their legal representatives.",

    "Student ticket warning":
      "You must have your student ID with you",

    "Student ticket requirement":
      "Please present your student ID at the entrance",

    "Child ticket warning":
      "Child ticket",

    "Child ticket requirement":
      "This ticket is intended for children aged 5 to 16"

  },

  ru,
  kk
};
const STORAGE_KEY = 'qatar-lang';

type Vars = Record<string, string | number | null | undefined>;

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'ru' || saved === 'kk') return saved;
  } catch {
    // storage can be blocked; fall through to the browser language
  }
  return 'en';
}

// The current language also lives outside React, so plain helpers (date formatting,
// status labels) can translate. Components re-render through the context below.
let current: Lang = initialLang();


export const intlLocale = (lang: Lang = current) => LANGS.find((l) => l.code === lang)?.locale ?? 'en-GB';

const fill = (text: string, vars?: Vars) =>
  vars ? text.replace(/\{(\w+)\}/g, (m, k: string) => (vars[k] === undefined || vars[k] === null ? m : String(vars[k]))) : text;

/** Translate an English text into the current language. */
export function t(text: string, vars?: Vars): string {
  const found =
  Object.prototype.hasOwnProperty.call(
    DICTS[current], text
  )
    ? DICTS[current][text]
    : undefined;
  const value = Array.isArray(found) ? found[found.length - 1] : found;
  return fill(value ?? text, vars);
}

interface I18n {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: typeof t;

  locale: string;
}

const I18nContext = createContext<I18n>({ lang: current, setLang: () => undefined, t, locale: intlLocale() });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(current);

  const setLang = useCallback((next: Lang) => {
    current = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // not saved, still switched for this visit
    }
    setLangState(next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // A new object on every language change makes every component that uses the hook re-render.
  const value = useMemo<I18n>(() => ({ lang, setLang, t, locale: intlLocale(lang) }), [lang, setLang]);
  return createElement(I18nContext.Provider, {value}, children);
}

/** Use in every component that shows text: const { t } = useI18n(); */
export const useI18n = () => useContext(I18nContext);

