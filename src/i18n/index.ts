/**
 * Arabic / English switching. Arabic text in the code is the key; English comes from en.json.
 * The language is read once at start-up (localStorage "darwajd.lang"); switching saves and
 * reloads, so module-level labels are translated too.
 */
import en from './en.json';

export type Lang = 'ar' | 'en';
const KEY = 'darwajd.lang';

function read(): Lang {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'ar' || v === 'en') return v;
  } catch {
    /* storage blocked */
  }
  return 'ar';
}

export const lang: Lang = read();
export const isEn = lang === 'en';

if (typeof document !== 'undefined') {
  document.documentElement.lang = lang;
  document.documentElement.dir = isEn ? 'ltr' : 'rtl';
}

const dict = en as Record<string, string>;

/** Translates an Arabic string. `{0}`, `{1}` … are replaced by the extra arguments. */
export function t(ar: string, ...args: unknown[]): string {
  let out = isEn ? (dict[ar] ?? ar) : ar;
  for (let i = 0; i < args.length; i++) out = out.split(`{${i}}`).join(String(args[i] ?? ''));
  return out;
}

/** Picks the English field of a record when the site is in English and the field is filled. */
export function loc(ar: string | null | undefined, enValue?: string | null): string {
  return (isEn && enValue ? enValue : ar ?? enValue) ?? '';
}

export function setLang(l: Lang) {
  try {
    localStorage.setItem(KEY, l);
  } catch {
    /* ignore */
  }
  window.location.reload();
}

/** Locale for dates and numbers. */
export const dateLocale = isEn ? 'en-GB' : 'ar-KW-u-nu-latn';
