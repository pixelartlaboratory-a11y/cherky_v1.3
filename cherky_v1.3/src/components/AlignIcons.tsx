import type { AlignOp } from "../lib/engine";

/**
 * The icons of the Align button and of its drop-down (multi-selection's button bar). They are drawn in the same 24 × 24 box, with the
 * same round line as every other button of the bar — the size and the thickness come from the button (see App), so they always match.
 *   · "menu"   the Align button itself: the same tidy-up grid icon
 *   · left / right / top / bottom: two cards that share an edge (the line)
 *   · distV / distH: a card between two edges, with equal room on both sides
 *   · "tidy"   the tidy-up option: four equal squares in a grid
 */
export const ALIGN_LABEL: Record<AlignOp | "menu" | "tidy", string> = {
  menu: "Align",
  left: "Align left",
  right: "Align right",
  top: "Align top",
  bottom: "Align bottom",
  distV: "Distribute vertical spacing",
  distH: "Distribute horizontal spacing",
  tidy: "Tidy up",
};

export function AlignGlyph({ op }: { op: AlignOp | "menu" | "tidy" }) {
  switch (op) {
    case "menu":
      return (
        <>
          <rect x="4" y="4" width="7" height="7" rx="1.5" />
          <rect x="13" y="4" width="7" height="7" rx="1.5" />
          <rect x="4" y="13" width="7" height="7" rx="1.5" />
          <rect x="13" y="13" width="7" height="7" rx="1.5" />
        </>
      );
    case "left":
      return (
        <>
          <path d="M4 3v18" />
          <rect x="7.5" y="5" width="12.5" height="5" rx="1.6" />
          <rect x="7.5" y="14" width="8" height="5" rx="1.6" />
        </>
      );
    case "right":
      return (
        <>
          <path d="M20 3v18" />
          <rect x="4" y="5" width="12.5" height="5" rx="1.6" />
          <rect x="8.5" y="14" width="8" height="5" rx="1.6" />
        </>
      );
    case "top":
      return (
        <>
          <path d="M3 4h18" />
          <rect x="5" y="7.5" width="5" height="12.5" rx="1.6" />
          <rect x="14" y="7.5" width="5" height="8" rx="1.6" />
        </>
      );
    case "bottom":
      return (
        <>
          <path d="M3 20h18" />
          <rect x="5" y="4" width="5" height="12.5" rx="1.6" />
          <rect x="14" y="8.5" width="5" height="8" rx="1.6" />
        </>
      );
    case "distV":
      return (
        <>
          <path d="M3 3.5h18M3 20.5h18" />
          <rect x="6" y="8.7" width="12" height="6.6" rx="1.8" />
        </>
      );
    case "distH":
      return (
        <>
          <path d="M3.5 3v18M20.5 3v18" />
          <rect x="8.7" y="6" width="6.6" height="12" rx="1.8" />
        </>
      );
    case "tidy":
      return (
        <>
          <rect x="4" y="4" width="7" height="7" rx="1.5" />
          <rect x="13" y="4" width="7" height="7" rx="1.5" />
          <rect x="4" y="13" width="7" height="7" rx="1.5" />
          <rect x="13" y="13" width="7" height="7" rx="1.5" />
        </>
      );
  }
}
