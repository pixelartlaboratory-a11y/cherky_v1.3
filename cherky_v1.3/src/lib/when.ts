import type { UiLang } from "./i18n";

/** the way dates and times are written in each language (English: the browser's own) */
const LOCALE: Record<UiLang, string | undefined> = { en: undefined, fa: "fa-IR-u-nu-arabext", es: "es", de: "de", fr: "fr", ar: "ar-u-nu-arab" };

/** when a board was last changed: always the date (the year too when it is not this one), then the time */
export const when = (ts: number, lang: UiLang) => {
  const d = new Date(ts);
  const loc = LOCALE[lang];
  const sameYear = d.getFullYear() === new Date().getFullYear();
  const date = d.toLocaleDateString(loc, sameYear ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
  const time = d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" });
  return `${date} · ${time}`;
};
