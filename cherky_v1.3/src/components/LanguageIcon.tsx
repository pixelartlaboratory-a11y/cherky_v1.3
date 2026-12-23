import { useLayoutEffect, useRef, useState } from "react";
import { isArabicScript, type UiLang } from "../lib/i18n";

interface Props {
  language: UiLang;
  size?: number;
}

/** the short name of every language, in the circle of its button */
const LABEL: Record<UiLang, string> = { en: "EN", fa: "فا", es: "ES", de: "DE", fr: "FR", ar: "عر" };

export default function LanguageIcon({ language, size = 24 }: Props) {
  const textRef = useRef<SVGTextElement>(null);
  const [offset, setOffset] = useState({ x: 12, y: 12 });
  const latin = !isArabicScript(language);

  useLayoutEffect(() => {
    let active = true;
    // Center the visible glyphs, not the font's unequal ascender/descender space.
    const center = () => {
      if (!active || !textRef.current) return;
      const box = textRef.current.getBBox();
      if (box.width && box.height) {
        setOffset({ x: 12 - box.x - box.width / 2, y: 12 - box.y - box.height / 2 });
      }
    };
    center();
    void document.fonts.ready.then(center);
    return () => { active = false; };
  }, [language]);

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="language-icon">
      <g transform={`translate(${offset.x} ${offset.y})`}>
        <text
          ref={textRef}
          x="0"
          y="0"
          direction="ltr"
          fill="currentColor"
          style={{
            fontFamily: latin ? "Inter, sans-serif" : "Estedad, Inter, sans-serif",
            fontSize: latin ? 9.5 : 11,
            fontWeight: latin ? 500 : 300,
            letterSpacing: 0,
          }}
        >
          {LABEL[language]}
        </text>
      </g>
    </svg>
  );
}
