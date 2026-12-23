import { useCallback, useEffect, useRef, useState } from "react";
import type { Engine } from "../lib/engine";
import { COLORS } from "../lib/theme";
import { t, useLang } from "../lib/i18n";
import { metrics, safe, useCompact } from "../lib/ui";

interface Props {
  engine: Engine;
  onChange: () => void;
}

/** how long the button is held (ms) to switch the language */
const HOLD = 450;

/** a touch on the button must not take the keyboard from the card (this is a native, non-passive listener: a React one cannot cancel a touch) */
const keepFocus = (e: TouchEvent) => {
  e.preventDefault();
};

/**
 * The microphone of the touch / mouse mode: a round button under the undo button, in the TOP-RIGHT corner of the page — never
 * beside a card any more. It is only there while a writing mode is on (a card is being written in, or a group's top card has been
 * brought up for writing), so the corner stays clear while the board is merely being looked at.
 *   tap  = dictate into the card (tap again to stop)
 *   hold = switch the voice language, English ⇄ فارسی
 * The words that are heard are shown under the button, reaching to the left.
 */
export default function VoiceInput({ engine, onChange }: Props) {
  useLang();
  const u = metrics(useCompact());
  const sa = safe(u.edge);
  const timer = useRef(0);
  const held = useRef(false);
  const down = useRef(false);
  const [pressing, setPressing] = useState(false);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // TYPE MODE is what brings the button: the selected card has the keyboard (its text box is focused — a double tap on the card). The
  // button comes and goes with that focus, so it re-renders whenever the focus moves.
  const [, bump] = useState(0);
  useEffect(() => {
    const again = () => void window.setTimeout(() => bump((n) => n + 1), 0);
    document.addEventListener("focusin", again);
    document.addEventListener("focusout", again);
    return () => {
      document.removeEventListener("focusin", again);
      document.removeEventListener("focusout", again);
    };
  }, []);

  // The press itself. A phone's browser can take the keyboard from the card's text box for a press on anything that is not a text box — and a
  // long press, which switches the language, is exactly what this button is for. So: the touch does not take the focus (keepFocus); the app
  // is told the button is pressed (engine.micPress), and ignores the blur if one comes anyway; the button stays while it is pressed; and if
  // the text box did lose the focus, it is given back — caret where it was — when the finger lets go.
  const btnEl = useRef<HTMLButtonElement | null>(null);
  const setBtn = useCallback((el: HTMLButtonElement | null) => {
    btnEl.current?.removeEventListener("touchstart", keepFocus);
    btnEl.current = el;
    el?.addEventListener("touchstart", keepFocus, { passive: false });
  }, []);
  const pressed = useRef<{ el: HTMLTextAreaElement; a: number; b: number } | null>(null);
  const tail = useRef(0);
  useEffect(
    () => () => {
      window.clearTimeout(tail.current);
      engine.micPress = false;
    },
    [engine],
  );

  // only while type mode is on — the card that is selected is the one that has the keyboard — (or while it is dictating), and nothing is being asked
  const field = document.activeElement as HTMLElement | null;
  const typingNow = !!engine.activeId && !!field && field.tagName === "TEXTAREA" && field.closest("[data-card]")?.getAttribute("data-card") === engine.activeId;
  const writing = typingNow || engine.voiceOn || engine.micPress;
  if (!writing || engine.confirm) return null;

  const dark = engine.dark;
  const fa = engine.kbLang === "fa";
  const on = engine.voiceOn;
  const asking = on && engine.voiceState === "asking";
  const hearing = on && engine.voiceHearing && !asking;
  const size = u.btn;
  // The words that are heard are typed straight into the card (Engine.voiceInterimText): nothing here shows them. The only thing said in a frame
  // is the question that must be answered — the microphone's permission.
  const text = asking ? t("Allow the microphone…") : "";

  // top-right corner, where it always was: four buttons down the column, well clear of undo
  const SLOT = 4 * (u.btn + u.gap);
  const place: React.CSSProperties = { right: sa.right, top: `calc(${sa.top} + ${SLOT}px)` };
  // the language this voice listens in: plain letters under the button, centred on it, no circle
  const LABEL_GAP = 6;
  const LABEL_H = 14;
  const label: React.CSSProperties = { right: sa.right, top: `calc(${sa.top} + ${SLOT + size + LABEL_GAP}px)`, width: size, height: LABEL_H };
  // the words that are heard sit under the language, growing to the left — and under them, while it listens, how to change the language
  const caption: React.CSSProperties = { right: sa.right, top: `calc(${sa.top} + ${SLOT + size + LABEL_GAP + LABEL_H + 8}px)` };

  const clear = () => {
    window.clearTimeout(timer.current);
    timer.current = 0;
    setPressing(false);
  };

  /** the press is over: the text box gets its focus back if the press took it, and the guard is let go of a moment later */
  const pressEnd = () => {
    const f = pressed.current;
    if (f && f.el.isConnected && document.activeElement !== f.el) {
      f.el.focus({ preventScroll: true });
      try {
        f.el.setSelectionRange(f.a, f.b);
      } catch {
        /* ignore */
      }
    }
    window.clearTimeout(tail.current);
    // (a blur that arrives a moment after the finger has gone still belongs to the press)
    tail.current = window.setTimeout(() => {
      engine.micPress = false;
      bump((n) => n + 1);
    }, 600);
  };

  const onDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const at = document.activeElement as HTMLTextAreaElement | null;
    pressed.current = at && at.tagName === "TEXTAREA" ? { el: at, a: at.selectionStart, b: at.selectionEnd } : null;
    window.clearTimeout(tail.current);
    engine.micPress = true;
    down.current = true;
    held.current = false;
    setPressing(true);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = 0;
      held.current = true;
      setPressing(false);
      engine.sound?.("hold"); // (the press has been held long enough)
      engine.toggleLang(); // (the voice listens in the other language from now on)
      navigator.vibrate?.(18);
      onChange();
    }, HOLD);
  };
  const onUp = () => {
    if (!down.current) return;
    down.current = false;
    const wasHeld = held.current;
    clear();
    pressEnd();
    if (wasHeld) return; // the hold already switched the language
    engine.toggleVoice();
    onChange();
  };
  const onCancel = () => {
    down.current = false;
    clear();
    pressEnd();
  };

  // the same colours as every other round button: white in the light theme, the dark panel colour in the dark one (gold while it listens)
  const fg = on ? COLORS.ink : dark ? COLORS.card : COLORS.umber;
  const bg = on ? COLORS.gold : dark ? "#26262a" : "#ffffff";

  return (
    <>
      {on && (
        <div className="pointer-events-none fixed z-[58] flex flex-col items-end gap-1.5" style={caption}>
          {text && (
          <div
            dir="auto"
            className="rise max-w-[min(300px,calc(100vw-96px))] truncate rounded-full px-3.5 py-1.5 text-[12px] font-medium"
            style={{
              background: dark ? "#26262a" : "#ffffff",
              color: dark ? COLORS.card : COLORS.umber,
              border: `1px solid ${dark ? "rgba(216,213,204,0.25)" : "rgba(71,68,64,0.2)"}`,
              boxShadow: "0 8px 20px -10px rgba(71,68,64,0.5)",
              fontFamily: fa ? '"Estedad", "Inter", sans-serif' : undefined,
            }}
          >
            {text}
          </div>
          )}
          {/* while it listens: how to change the language (tiny, quiet) */}
          {on && (
            <div
              data-voice-hint
              dir="auto"
              className="px-1 text-[9px] font-medium leading-none"
              style={{ color: dark ? COLORS.card : COLORS.umber, opacity: 0.62, fontFamily: fa ? '"Estedad", "Inter", sans-serif' : undefined }}
            >
              {t("hold to change language")}
            </div>
          )}
        </div>
      )}
      {/* the language this voice listens in: just its letters, under the button */}
      <div
        aria-hidden
        data-voice-lang
        className="pointer-events-none fixed z-[58] text-center text-[10px] font-bold leading-[14px] tracking-wide"
        style={{ ...label, color: dark ? COLORS.card : COLORS.umber, opacity: 0.85, fontFamily: fa ? '"Estedad", "Inter", sans-serif' : undefined }}
      >
        {fa ? "فا" : "EN"}
      </div>
      <button
        ref={setBtn}
        key={engine.activeId}
        type="button"
        data-ui
        // (nothing is played into a voice that is being dictated: no button sound from the microphone)
        data-nosound
        tabIndex={-1}
        aria-label={on ? t("Stop voice input") : t("Voice input — tap to dictate, hold to switch language")}
        aria-pressed={on}
        title={t("Voice input · tap to dictate · hold to switch language (now {lang})", { lang: fa ? "فارسی" : t("English") })}
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
        // (a press on the button must not take the keyboard focus away from the card: the phone's keyboard would close)
        onMouseDown={(e) => e.preventDefault()}
        onContextMenu={(e) => e.preventDefault()}
        className="voice-pop fixed z-[58] flex touch-none select-none items-center justify-center rounded-full"
        style={{
          ...place,
          width: size,
          height: size,
          background: bg,
          color: fg,
          border: `1.5px solid ${dark ? COLORS.card : COLORS.umber}`,
          boxShadow: "0 2px 4px rgba(71,68,64,0.2), 0 12px 24px -12px rgba(71,68,64,0.5)",
          transform: pressing ? "scale(0.94)" : "none",
          transition: "transform .12s ease, background .2s ease",
          WebkitTapHighlightColor: "transparent",
        }}
      >
        {on && !asking && (
          <span
            aria-hidden
            className="mic-pulse pointer-events-none absolute inset-0 rounded-full"
            style={{ background: COLORS.gold, animationDuration: hearing ? "0.7s" : "2s" }}
          />
        )}
        <svg width={size * 0.44} height={size * 0.44} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="relative" aria-hidden>
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5.5 11a7 7 0 0 0 14 0M12 18v3" />
        </svg>
        {/* the ring that closes while the button is held: centred on the button's own middle (an inset would count from inside its 1.5 px border and sit off-centre) */}
        {pressing && (
          <svg aria-hidden className="pointer-events-none absolute left-1/2 top-1/2" viewBox="0 0 100 100" style={{ width: size + 10, height: size + 10, transform: "translate(-50%, -50%)" }}>
            <circle
              className="hold-ring"
              style={{ ["--hold-ms" as string]: `${HOLD}ms` }}
              cx="50"
              cy="50"
              r="47"
              fill="none"
              stroke={dark ? COLORS.gold : COLORS.clay}
              strokeWidth="4"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray="1 1"
              transform="rotate(-90 50 50)"
            />
          </svg>
        )}
      </button>
    </>
  );
}
