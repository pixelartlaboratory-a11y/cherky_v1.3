import { useEffect, useRef } from "react";
import type { Engine } from "../lib/engine";
import { COLORS, FONT_SNAPS } from "../lib/theme";

interface Props {
  engine: Engine;
  onChange: () => void;
}

/** room at both ends of the pill for the small "−" and "+" */
const END = 28;

/**
 * The magnet of the three marked sizes is LOW: a finger within HOLD px of a dot holds the handle on it (the size is exactly that one),
 * and from there to PULL px the handle is only slowed and then catches up with the finger — so it never jumps, and a size between two
 * dots is as easy to reach as ever. Further than PULL px the dot has no say at all.
 */
const HOLD = 3;
const PULL = 8;

/** where a finger `d` px from a dot puts the handle (px from that dot): held close in, then catching up smoothly */
function pull(d: number): number {
  const a = Math.abs(d);
  if (a >= PULL) return d;
  if (a <= HOLD) return 0;
  return Math.sign(d) * (a - HOLD) * (PULL / (PULL - HOLD));
}

/** a press held on "−" / "+" repeats after this long (ms), then every STEP_MS */
const REPEAT_AFTER = 380;
const STEP_MS = 70;

/**
 * The text-size slider: a thin pill that drops down right under the button bar of the selected card, with a small "−" at one end and a
 * "+" at the other. Slide the round handle to change the text size of the card; it is gently magnetic to the three small dots on the
 * track (the normal size and two larger ones), and gives a soft latch when it takes hold of one. A press on "−" or "+" makes the text
 * one size smaller or larger (held: it keeps going). While the handle is being slid the rest of the bar is hidden (see
 * Engine.fontSliding), and it comes back when the finger lets go. Like the bar, the slider goes with its card.
 */
export default function FontSlider({ engine, onChange }: Props) {
  const drag = useRef<number | null>(null);
  /** the dot the handle is held on right now (null = none): the latch sounds once, when it takes hold */
  const latched = useRef<number | null>(null);
  /** a press held on "−" / "+": its timers */
  const repeat = useRef<{ wait: number; run: number } | null>(null);

  const stop = () => {
    const r = repeat.current;
    if (!r) return;
    window.clearTimeout(r.wait);
    window.clearInterval(r.run);
    repeat.current = null;
  };
  useEffect(() => stop, []);

  const g = engine.fontSliderGeom();
  if (!g) return null;

  const ink = engine.dark ? COLORS.card : COLORS.umber;
  const panel = engine.dark ? "#26262a" : "#ffffff";
  const trackL = g.x + END;
  const trackW = g.w - END * 2;
  const span = g.max - g.min;
  const k = (g.value - g.min) / span;
  /** the x of a size along the track (px from its left end) */
  const at = (v: number) => ((v - g.min) / span) * trackW;

  // (only the horizontal place of the finger counts: the card grows downwards while its text grows, and the slider with it)
  const apply = (clientX: number) => {
    const px = Math.min(trackW, Math.max(0, clientX - trackL));
    let near = FONT_SNAPS[0];
    for (const s of FONT_SNAPS) if (Math.abs(px - at(s)) < Math.abs(px - at(near))) near = s;
    const d = px - at(near);
    if (Math.abs(d) <= HOLD) {
      if (latched.current !== near) {
        latched.current = near;
        engine.sound?.("snap");
      }
    } else if (Math.abs(d) > PULL) latched.current = null;
    const x = at(near) + pull(d);
    engine.setCardFont(g.id, g.min + (x / trackW) * span);
    onChange();
  };

  /** one size smaller (−1) or larger (+1). A size that is one of the dots latches; otherwise a press makes its soft touch (a held press: only the latches). */
  const step = (dir: 1 | -1, first: boolean) => {
    const now = engine.fontSliderGeom();
    if (!now) return stop();
    const next = Math.min(now.max, Math.max(now.min, now.value + dir));
    if (next === now.value) return stop();
    engine.setCardFont(now.id, next);
    if (FONT_SNAPS.includes(next)) engine.sound?.("snap");
    else if (first) engine.sound?.("tap");
    onChange();
  };

  const end = () => {
    stop();
    if (drag.current === null) return;
    drag.current = null;
    latched.current = null;
    engine.fontSliding = false;
    onChange();
  };

  return (
    <div
      data-ui
      role="slider"
      aria-label="Text size"
      aria-valuemin={g.min}
      aria-valuemax={g.max}
      aria-valuenow={g.value}
      className="fixed z-[46] touch-none select-none"
      style={{
        left: g.x,
        top: g.y,
        width: g.w,
        height: g.h,
        borderRadius: 999,
        border: `1.3px solid ${ink}`,
        background: panel,
        boxShadow: "0 8px 18px -10px rgba(71,68,64,0.45)",
        color: ink,
        cursor: "ew-resize",
      }}
      // (a press on the slider must not take the keyboard focus away from a card that is being typed in)
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
        stop();
        // a press on the "−" or the "+" (the room at either end of the pill) steps the size; a press on the track takes the handle
        if (e.clientX < trackL || e.clientX > trackL + trackW) {
          const dir = e.clientX < trackL ? -1 : 1;
          step(dir, true);
          const r = { wait: 0, run: 0 };
          r.wait = window.setTimeout(() => {
            r.run = window.setInterval(() => step(dir, false), STEP_MS);
          }, REPEAT_AFTER);
          repeat.current = r;
          return;
        }
        drag.current = e.pointerId;
        // (taking hold of a handle that is already on a dot does not latch again)
        latched.current = FONT_SNAPS.includes(g.value) ? g.value : null;
        engine.fontSliding = true;
        apply(e.clientX);
      }}
      onPointerMove={(e) => {
        if (drag.current === e.pointerId) apply(e.clientX);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      {/* the small "−" and "+" at the two ends */}
      <span aria-hidden className="pointer-events-none absolute left-0 top-0 flex h-full items-center justify-center" style={{ width: END, opacity: 0.8 }}>
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
          <path d="M1.5 5h7" />
        </svg>
      </span>
      <span aria-hidden className="pointer-events-none absolute right-0 top-0 flex h-full items-center justify-center" style={{ width: END, opacity: 0.8 }}>
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
          <path d="M1.5 5h7M5 1.5v7" />
        </svg>
      </span>
      {/* the track, filled up to the handle */}
      <div aria-hidden className="pointer-events-none absolute" style={{ left: END, width: trackW, top: "50%", height: 2, marginTop: -1, borderRadius: 2, background: ink, opacity: 0.25 }} />
      <div aria-hidden className="pointer-events-none absolute" style={{ left: END, width: trackW * k, top: "50%", height: 2, marginTop: -1, borderRadius: 2, background: ink, opacity: 0.8 }} />
      {/* the three sizes the handle is magnetic to: small dots on the track (a ring of the pill's colour keeps them clear of the filled line) */}
      {FONT_SNAPS.map((s) => (
        <div
          key={s}
          aria-hidden
          className="pointer-events-none absolute"
          style={{
            left: END + at(s) - 2.5,
            top: "50%",
            width: 5,
            height: 5,
            marginTop: -2.5,
            borderRadius: 999,
            background: ink,
            boxShadow: `0 0 0 1.5px ${panel}`,
            opacity: s <= g.value ? 1 : 0.55,
          }}
        />
      ))}
      <div
        aria-hidden
        className="pointer-events-none absolute"
        style={{
          left: END + trackW * k - 9,
          top: "50%",
          width: 18,
          height: 18,
          marginTop: -9,
          borderRadius: 999,
          background: ink,
          boxShadow: `0 0 0 3px ${panel}`,
        }}
      />
    </div>
  );
}
