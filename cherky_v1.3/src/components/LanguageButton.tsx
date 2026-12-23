import { cycleLang, LANG_NAMES, t, useLang } from "../lib/i18n";
import LanguageIcon from "./LanguageIcon";

interface Props {
  /** the row it sits in is a touch shorter on a phone */
  compact?: boolean;
}

/**
 * The language switch: a small round button with the language's short name in it — "EN", "فا" … (LanguageIcon draws the letters, the
 * button draws the circle). It sits at the LEFT of a page's top row, the same quiet place it had on the main menu: it is there at a low
 * opacity and comes up when it is pointed at. Tap it to change the language — it cycles through them all.
 */
export default function LanguageButton({ compact = false }: Props) {
  const lang = useLang();
  const name = `${t("Language")}: ${LANG_NAMES[lang]}`;
  const size = compact ? 28 : 32;
  return (
    <button
      type="button"
      data-ui
      onClick={cycleLang}
      aria-label={name}
      title={name}
      className="flex shrink-0 cursor-pointer items-center justify-center rounded-full border border-current opacity-40 transition hover:opacity-100 active:scale-95"
      style={{ width: size, height: size }}
    >
      <LanguageIcon language={lang} size={compact ? 22 : 24} />
    </button>
  );
}
