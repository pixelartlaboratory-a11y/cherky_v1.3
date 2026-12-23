import type { ReactNode } from "react";
import type { Engine } from "../lib/engine";
import { COLORS } from "../lib/theme";
import { t, useLang } from "../lib/i18n";
import { metrics, safe, useCompact } from "../lib/ui";

interface Props {
  engine: Engine;
  onChange: () => void;
  onNewBoard?: () => void;
}

const icon = (children: ReactNode, w: number) => (
  <svg width={w} height={w} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

export default function ZoomControls({ engine, onChange, onNewBoard }: Props) {
  useLang();
  const u = metrics(useCompact());
  const sa = safe(u.edge);
  const dark = engine.dark;
  const ink = dark ? COLORS.card : COLORS.umber;
  // The fit view button is never held back: while a card is being typed in the view stays still for everything else, but this button
  // is the one way out of any view, so it is always live (Engine.fitView lets go of the lock itself).
  const held = false;

  const style: React.CSSProperties = {
    width: u.btn,
    height: u.btn,
    padding: 0,
    background: dark ? "#26262a" : "#ffffff",
    color: ink,
    border: `1.5px solid ${ink}`,
  };
  const act = (fn: () => void) => () => {
    fn();
    onChange();
  };
  const keep = (e: React.MouseEvent) => e.preventDefault();
  const base = "flex shrink-0 items-center justify-center rounded-full transition-transform active:scale-95";
  const ic = u.btn < 40 ? 16 : 18;
  const snap = engine.snapOn;
  const viewStyle: React.CSSProperties = held ? { ...style, opacity: 0.4 } : style;
  // (a switch that is on has the gold of the grid button)
  const onStyle: React.CSSProperties = { ...style, background: dark ? "rgba(227,209,165,0.16)" : "rgba(227,209,165,0.45)", borderColor: dark ? COLORS.gold : "#b8892b", color: dark ? COLORS.gold : COLORS.ink };
  const snapStyle: React.CSSProperties = snap ? onStyle : style;
  const focus = engine.autoFocus;
  const links = engine.linksOn;

  const ZoomFitIcon = () => (
    <svg width={ic} height={ic} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 10V4h6" />
      <path d="M20 10V4h-6" />
      <path d="M4 14v6h6" />
      <path d="M20 14v6h-6" />
    </svg>
  );

  return (
    <div data-ui className="fixed z-[31] flex flex-col items-center" style={{ right: sa.right, bottom: sa.bottom, width: u.btn, gap: u.gap }}>
      {onNewBoard && (
        <button type="button" aria-label={t("New board")} title={t("New board")} onMouseDown={keep} onClick={act(onNewBoard)} className={base} style={style}>
          {icon(<><line x1="12" y1="6.5" x2="12" y2="17.5" /><line x1="6.5" y1="12" x2="17.5" y2="12" /></>, ic)}
        </button>
      )}
      {/* the linking lines: the link icon — two links of a chain, hooked through each other. On (gold, like the other switches, and on by
          default), a tapped card / group shows its four dots to pull an arrow out of; off, there are no dots and no arrows to be made */}
      <button
        type="button"
        data-links
        aria-label={t("Link lines")}
        title={t("Link lines")}
        aria-pressed={links}
        onMouseDown={keep}
        onClick={act(() => engine.toggleLinks())}
        className={base}
        style={links ? onStyle : style}
      >
        {/* the link icon every editor uses: two links of a chain, hooked through each other */}
        {icon(<><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></>, ic)}
      </button>
      {/* centring on the card that is made or written in: two arrows closing in on a line — on, the board brings the card to the middle and zooms
          in on it when the board is far out; off, it stays exactly as it is */}
      <button
        type="button"
        data-autofocus
        aria-label={t("Centre on the card you write in")}
        title={t("Centre on the card you write in")}
        aria-pressed={focus}
        onMouseDown={keep}
        onClick={act(() => engine.toggleAutoFocus())}
        className={base}
        style={focus ? onStyle : style}
      >
        {icon(<><path d="M3.2 8.2l3.8 3.8-3.8 3.8" /><path d="M12 5.5v13" /><path d="M20.8 8.2L17 12l3.8 3.8" /></>, ic)}
      </button>
      <button type="button" aria-label={t("Snap cards to each other")} title={t("Snap cards to each other")} aria-pressed={snap} onMouseDown={keep} onClick={act(() => engine.toggleSnap())} className={base} style={snapStyle}>
        {icon(<path d="M8.5 3.5v17M15.5 3.5v17M3.5 8.5h17M3.5 15.5h17" />, ic)}
      </button>
      <button type="button" aria-label={t("Zoom to fit")} title={t("Zoom to fit")} disabled={held} onMouseDown={keep} onClick={act(() => engine.fitView())} className={base} style={viewStyle}>
        <ZoomFitIcon />
      </button>
    </div>
  );
}
