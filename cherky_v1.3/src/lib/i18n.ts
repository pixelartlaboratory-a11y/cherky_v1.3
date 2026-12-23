import { useSyncExternalStore } from "react";
import { AR } from "./locales/ar";
import { DE } from "./locales/de";
import { ES } from "./locales/es";
import { FA } from "./locales/fa";
import { FR } from "./locales/fr";

/**
 * The interface language: English first, then Farsi, Spanish, German, French and Arabic.
 *
 * Every text in the app is written in English and passed through `t()`. In another language `t()` looks the English text up in that
 * language's dictionary (see ./locales); a text without an entry simply stays English, so nothing can ever go missing. A text with a
 * number or a name in it is a template — `t("Stacked · {n} cards", { n })` — and a finished English sentence that matches a template
 * (the engine's toasts are made that way) is translated as well. "cherky" is a name and is never translated.
 */

/** the two languages that dictation and the on-board keyboard understand */
export type Lang = "en" | "fa";
/** the languages of the interface */
export type UiLang = "en" | "fa" | "es" | "de" | "fr" | "ar";

export const UI_LANGS: UiLang[] = ["en", "fa", "es", "de", "fr", "ar"];
/** every language in its own words (they are never translated) */
export const LANG_NAMES: Record<UiLang, string> = { en: "English", fa: "فارسی", es: "Español", de: "Deutsch", fr: "Français", ar: "العربية" };

const KEY = "cholo:lang";

const isUiLang = (v: unknown): v is UiLang => typeof v === "string" && (UI_LANGS as string[]).includes(v);

/** English is the language of the first visit — whatever the browser speaks */
function load(): UiLang {
  try {
    const v = localStorage.getItem(KEY);
    return isUiLang(v) ? v : "en";
  } catch {
    return "en";
  }
}

let lang: UiLang = load();
const subs = new Set<() => void>();

/** Farsi and Arabic: written in the Arabic script, from right to left, set in Estedad */
export const isArabicScript = (l: UiLang): boolean => l === "fa" || l === "ar";

/** the reading direction of the language (Farsi and Arabic flow right to left) */
export const dirOf = (l: UiLang): "rtl" | "ltr" => (isArabicScript(l) ? "rtl" : "ltr");

function apply() {
  if (typeof document === "undefined") return;
  const r = document.documentElement;
  r.lang = lang;
  // (the Farsi rules of the stylesheet — Estedad, no letter-spacing — are the rules of every Arabic-script language)
  r.classList.toggle("lang-fa", isArabicScript(lang));
}
apply();

export const getLang = (): UiLang => lang;

export function setLang(l: UiLang) {
  if (l === lang) return;
  lang = l;
  try {
    localStorage.setItem(KEY, l);
  } catch {
    /* ignore */
  }
  apply();
  subs.forEach((f) => f());
}

/** the next language of the list (the settings menu has one button for all of them) */
export const cycleLang = () => setLang(UI_LANGS[(UI_LANGS.indexOf(lang) + 1) % UI_LANGS.length]);

/** a component that shows texts calls this: it renders again when the language changes */
export function useLang(): UiLang {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => lang,
    () => "en" as UiLang,
  );
}

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
/** 0-9 → ۰-۹ */
export const faDigits = (s: string) => s.replace(/\d/g, (d) => FA_DIGITS[+d]);
/** 0-9 → ٠-٩ */
export const arDigits = (s: string) => s.replace(/\d/g, (d) => AR_DIGITS[+d]);
const digitsOf = (l: UiLang) => (l === "fa" ? faDigits : l === "ar" ? arDigits : null);
/** a number as it is written in the current language */
export const num = (n: number | string) => (digitsOf(lang) ?? String)(String(n));

type Vars = Record<string, string | number>;

function fill(tpl: string, vars: Vars | undefined, l: UiLang): string {
  if (!vars) return tpl;
  const digits = digitsOf(l);
  return tpl.replace(/\{(\w+)\}/g, (_, k: string) => {
    const v = vars[k];
    if (v === undefined) return "";
    return digits && (typeof v === "number" || k === "n" || k === "pct") ? digits(String(v)) : String(v);
  });
}

const DICTS: Partial<Record<UiLang, Record<string, string>>> = { fa: FA, es: ES, de: DE, fr: FR, ar: AR };

/** the templates of the dictionary ("Stacked · {n} cards"), turned into patterns that finished English sentences can be matched with */
const TEMPLATES: { re: RegExp; names: string[]; key: string }[] = Object.keys(FA)
  .filter((k) => k.includes("{"))
  .map((k) => {
    const names: string[] = [];
    const src = k
      .split(/(\{\w+\})/)
      .map((part) => {
        const m = /^\{(\w+)\}$/.exec(part);
        if (!m) return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        names.push(m[1]);
        return m[1] === "n" || m[1] === "pct" ? "(\\d+)" : "(.+?)";
      })
      .join("");
    return { re: new RegExp(`^${src}$`), names, key: k };
  });

/**
 * A text in the current language. `key` is the English text; `vars` fills its {placeholders}.
 * Texts that have no entry in the dictionary of the language stay as they are.
 */
export function t(key: string, vars?: Vars): string {
  const dict = DICTS[lang];
  if (!dict) return fill(key, vars, lang);
  const hit = dict[key];
  if (hit !== undefined) return fill(hit, vars, lang);
  if (!vars) {
    // a finished English sentence that was made from a template
    for (const tp of TEMPLATES) {
      const out = dict[tp.key];
      if (out === undefined) continue;
      const m = tp.re.exec(key);
      if (!m) continue;
      const v: Vars = {};
      tp.names.forEach((nm, i) => (v[nm] = m[i + 1]));
      return fill(out, v, lang);
    }
  }
  return fill(key, vars, lang);
}
