import { CARD_COLORS, VIVID_COLORS } from "../lib/theme";

/**
 * Pizza-slice colour segments inside a circle. Each colour gets an equal wedge — no gradient, hard edges between them.
 * Returns an SVG with pie slices.
 */
function PieSlices({ colors, size }: { colors: string[]; size: number }) {
  const r = size / 2;
  const n = colors.length;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 h-full w-full" aria-hidden>
      {colors.map((color, i) => {
        const a0 = (2 * Math.PI * i) / n - Math.PI / 2;
        const a1 = (2 * Math.PI * (i + 1)) / n - Math.PI / 2;
        const x0 = r + r * Math.cos(a0);
        const y0 = r + r * Math.sin(a0);
        const x1 = r + r * Math.cos(a1);
        const y1 = r + r * Math.sin(a1);
        const large = a1 - a0 > Math.PI ? 1 : 0;
        return <path key={i} d={`M${r} ${r}L${x0} ${y0}A${r} ${r} 0 ${large} 1 ${x1} ${y1}Z`} fill={color} />;
      })}
    </svg>
  );
}

interface Props {
  /** the circle's centre and radius (screen px) */
  x: number;
  y: number;
  r: number;
  /** a colour that is not one of the circles is in use: the ring is heavier (like the ring of the chosen colour) */
  on: boolean;
  /** show the neutral card colours instead of the vivid ones */
  neutral?: boolean;
  /** the colour of the page round the circles (their ring is drawn in it) */
  ground: string;
  label: string;
  onPress: () => void;
}

/**
 * The one more circle at the end of the colour circles — of a card and of a line alike: a pizza of hard-edged colour slices inside a
 * circle of the same size and the same ring as the colours. A tap swaps the colours for the bright ones — and back.
 *
 * When the vivid colours are out (`neutral`), the slices show the usual card colours (the way back). Otherwise, the slices show the
 * vivid colours (what tapping will switch to).
 */
export default function ColorWheel({ x, y, r, on, neutral = false, ground, label, onPress }: Props) {
  const colors = neutral ? CARD_COLORS : VIVID_COLORS;
  const d = r * 2;
  return (
    <button
      type="button"
      data-ui
      data-color-wheel
      aria-label={label}
      title={label}
      aria-pressed={on}
      onClick={onPress}
      onMouseDown={(e) => e.preventDefault()}
      className="hit-pad fixed z-[55] overflow-hidden rounded-full"
      style={{
        left: x - r,
        top: y - r,
        width: d,
        height: d,
        boxShadow: `inset 0 0 0 1px rgba(71,68,64,0.35), 0 0 0 ${on ? 3 : 2}px ${ground}`,
      }}
    >
      <PieSlices colors={colors} size={d} />
    </button>
  );
}
