export const COLORS = {
  white: "#FFFFFF",
  card: "#D8D5CC",
  /** the pale, warm white of the second card colour */
  ivory: "#F3F0E8",
  ink: "#171719",
  sand: "#A99A86",
  clay: "#756052",
  umber: "#474440",
  gold: "#E3D1A5",
} as const;

/** The colours a card can be given (the first is the normal card colour). */
export const CARD_COLORS: string[] = [COLORS.card, COLORS.ivory, COLORS.gold, COLORS.sand, COLORS.clay, COLORS.umber];

/**
 * The bright colours: what the colour wheel circle (the last one of the colour circles — of a card or of a line) swaps the colours for.
 * Full and lively, a little on the warm side: red, orange, yellow, green, blue, violet.
 */
export const VIVID_COLORS: string[] = ["#E5483D", "#F28A2E", "#F5C12E", "#43B05C", "#3478E0", "#7B4FCB"];

/**
 * The line that shows what is selected — round a card, a deck or an open group, and the dots on their edges: the app's dark colour on the
 * light board, the pale ivory of the card colours on the dark one. (It stands outside the card, so it only has to stand out from the board.)
 */
export const selectionInk = (boardDark: boolean): string => (boardDark ? COLORS.ivory : COLORS.umber);


const DARK = new Set<string>([COLORS.clay, COLORS.umber]);

/** a colour written as #rrggbb */
export const isHexColor = (c: unknown): c is string => typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c);

/** a card colour that needs the light text: the palette's own two dark ones, and any other colour that the light text reads better on than the dark */
export function isDark(color: string): boolean {
  const c = color.toUpperCase();
  if (CARD_COLORS.includes(c)) return DARK.has(c);
  return isHexColor(c) && luminance(c) < 0.155;
}

/** a colour between two #rrggbb colours: t = 0 is `a`, t = 1 is `b` */
export function mixHex(a: string, b: string, t: number): string {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = rgb(a);
  const y = rgb(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}

/** a #rrggbb colour at the given opacity (0 … 1), as a css colour */
export function withAlpha(hex: string, a: number): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** how well two #rrggbb colours stand apart (WCAG contrast ratio: 1 = the same … 21 = black on white) */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * The colour of the app's own card palette that stands out best from every one of the given colours — for the border and the icon of a
 * button that is filled with a card's colour, and for the text handles / highlight of the card that is being typed in. (Never the card's
 * own colour.) With several colours it is the one whose WORST contrast is the best.
 */
export function contrastWith(colors: string[], palette: readonly string[] = CARD_COLORS): string {
  let best = palette[0];
  let bestMin = -1;
  for (const p of palette) {
    const m = Math.min(...colors.map((c) => contrastRatio(p, c)));
    if (m > bestMin) {
      best = p;
      bestMin = m;
    }
  }
  return best;
}

/** Dark cards use the normal card colour for text. */
export function textColorFor(color: string): string {
  return isDark(color) ? COLORS.card : COLORS.ink;
}

/** a group's title: the height of its box (card px) and how far it floats above the top of the group — in SCREEN px, so that the
 *  distance looks the same at every zoom level, for a closed deck and for an expanded group's frame alike */
export const TITLE_H = 22;
export const TITLE_GAP = 12;

export const CARD_W = 210;
export const CARD_H = 300;
/** the shortest a card gets: room for one line of text (a card is as tall as its text, and never shorter than this) */
export const MIN_H = 56;
/** the tallest a card may get. There is no limit on how much text a card holds: the card simply grows with it, so this is only a
 *  guard against a runaway measurement — it is far more text than anyone will ever type into one card. */
export const MAX_H = 100000;
export const BG_SCALE = 0.5;
export const BG_OPACITY = 0.8;
export const MIN_FONT = 11;
export const MAX_FONT = 44;
export const DEFAULT_FONT = 17;
/**
 * The three sizes the text-size slider is gently magnetic to (they are marked on it with small dots): the normal size first, then two
 * larger ones, nine points apart — so the dots sit evenly along the track. The pull is low: it only holds the handle when it comes
 * close, and lets go the moment the finger moves on.
 */
export const FONT_SNAPS: readonly number[] = [DEFAULT_FONT, 26, 35];

/**
 * The highlighter pen. Its colour is the yellow that cards used to turn when they were linked (the gold, hue 43°),
 * at full strength, and it is always drawn at exactly 10% opacity. (The pale gold of the old card colour itself
 * would be invisible at 10% on a grey card; the same hue at full saturation gives a soft but readable tint.)
 */
export const MARK_RGB = "255, 183, 0";
export const MARK_OPACITY = 0.1;
export const MARK = `rgba(${MARK_RGB}, ${MARK_OPACITY})`;
