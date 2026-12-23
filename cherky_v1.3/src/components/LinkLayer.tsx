import type { LinkShape } from "../lib/links";

/**
 * The arrows between cards and groups. One SVG over the whole screen, in SCREEN pixels (the engine works out where every line runs from
 * where its cards are on the screen), so a line keeps the same thickness at every zoom.
 *
 * It is placed in the page BEFORE the board's own layer — and so it is under everything that is on the board: every card, every group
 * and its frame, the marks, the buttons. A line that crosses a card simply goes behind it. It takes no touches itself: a tap on a line
 * is matched against the lines' geometry by the board (see Engine.linkAt).
 *
 * The arrowhead is a small FILLED triangle in the line's own colour. A selected line has a soft halo; a dashed one has dashes.
 */
export default function LinkLayer({ shapes }: { shapes: LinkShape[] }) {
  if (!shapes.length) return null;
  return (
    <svg aria-hidden data-link-layer className="pointer-events-none absolute inset-0 h-full w-full" style={{ overflow: "visible" }}>
      {shapes.map((s) => (
        <g key={s.id} opacity={s.preview ? 0.92 : 1}>
          {s.selected && (
            <>
              <path d={s.d} fill="none" stroke={s.ink} strokeOpacity={0.2} strokeWidth={s.w + 6} strokeLinecap="round" />
              <path d={s.head} fill={s.ink} fillOpacity={0.2} stroke={s.ink} strokeOpacity={0.2} strokeWidth={6} strokeLinejoin="round" />
            </>
          )}
          <path
            d={s.d}
            fill="none"
            stroke={s.ink}
            strokeWidth={s.w}
            strokeLinecap={s.dashed ? "butt" : "round"}
            strokeDasharray={s.dashed ? `${s.w * 4} ${s.w * 3.2}` : undefined}
          />
          <path d={s.head} fill={s.ink} stroke={s.ink} strokeWidth={0.6} strokeLinejoin="round" />
        </g>
      ))}
    </svg>
  );
}
