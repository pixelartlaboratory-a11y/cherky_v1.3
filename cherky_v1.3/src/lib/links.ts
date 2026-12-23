// Links: arrows drawn between two cards / groups.
//
// A link joins one SIDE (top / right / bottom / left — always the middle of that edge) of a card or a group to one side of another. It has
// a colour and may be dashed. This file is only data and geometry (no engine, no React): where an arrow runs, how its head is drawn and
// how a tap is matched against it. The engine (engine.ts) owns the list of links and the gestures; LinkLayer / LinkControls draw them.

import { CARD_COLORS, COLORS, isHexColor } from "./theme";

export type LinkSide = "t" | "r" | "b" | "l";
export const LINK_SIDES: LinkSide[] = ["t", "r", "b", "l"];

/** what an end of a link is stuck to: a card, or a whole group (a deck, or an open group's frame) — and the side of it */
export interface LinkEnd {
  kind: "card" | "group";
  id: string;
  side: LinkSide;
}

export interface Link {
  id: string;
  /** the arrow starts here … */
  a: LinkEnd;
  /** … and its head is here */
  b: LinkEnd;
  color: string;
  dashed: boolean;
  /** how thick the line is: 0 thin, 1 normal, 2 thick */
  weight: LinkWeight;
}

/**
 * The thickness of a line — TWO of them, no more: the MEDIUM one (the one every new line is made with) and the BOLD one. A tap on the
 * thickness button of a line's bar switches between them; there is no row of thicknesses to pick from any more. (A board saved with an
 * old thin line reads it back as medium: see linkWeightOf.)
 */
export type LinkWeight = 1 | 2;
export const MEDIUM_WEIGHT: LinkWeight = 1;
export const BOLD_WEIGHT: LinkWeight = 2;
export const DEFAULT_LINK_WEIGHT: LinkWeight = MEDIUM_WEIGHT;
/** the thickness of each, relative to the medium line — and the size of the arrowhead that goes with it */
const WEIGHT_LINE: Record<LinkWeight, number> = { 1: 1, 2: 1.47 };
const WEIGHT_HEAD: Record<LinkWeight, number> = { 1: 1, 2: 1.15 };
/** the thickness a line reads from a saved board: medium or bold — anything else (an old thin line, or nonsense) reads back as medium */
export const linkWeightOf = (v: unknown): LinkWeight => (v === BOLD_WEIGHT ? BOLD_WEIGHT : MEDIUM_WEIGHT);

/** the colours a line can be given: exactly the colours of a card (and, like a card, any colour picked with the colour wheel) */
export const LINK_COLORS: string[] = CARD_COLORS;
/** the normal line is the dark one of the palette */
export const DEFAULT_LINK_COLOR = COLORS.umber;

/**
 * The colour a line is really drawn in: as it was picked — except the normal dark line (the palette's last colour), which is the app's
 * ink: dark on the light board, ivory on the dark one.
 */
export function linkInk(color: string, dark: boolean): string {
  return dark && color.toUpperCase() === COLORS.umber ? COLORS.ivory : color;
}

export const isLinkColor = isHexColor;

export interface Pt {
  x: number;
  y: number;
}

export interface ScreenBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const NORMAL: Record<LinkSide, Pt> = { t: { x: 0, y: -1 }, r: { x: 1, y: 0 }, b: { x: 0, y: 1 }, l: { x: -1, y: 0 } };

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** the middle of one edge of a box */
export function sidePoint(b: ScreenBox, s: LinkSide): Pt {
  switch (s) {
    case "t":
      return { x: (b.left + b.right) / 2, y: b.top };
    case "b":
      return { x: (b.left + b.right) / 2, y: b.bottom };
    case "l":
      return { x: b.left, y: (b.top + b.bottom) / 2 };
    default:
      return { x: b.right, y: (b.top + b.bottom) / 2 };
  }
}

function segDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / l2, 0, 1) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** the edge of a box that a point is closest to (a point inside the box: the nearest wall) */
export function nearestSide(b: ScreenBox, p: Pt): LinkSide {
  const tl = { x: b.left, y: b.top };
  const tr = { x: b.right, y: b.top };
  const br = { x: b.right, y: b.bottom };
  const bl = { x: b.left, y: b.bottom };
  const d: [LinkSide, number][] = [
    ["t", segDist(p, tl, tr)],
    ["b", segDist(p, bl, br)],
    ["l", segDist(p, tl, bl)],
    ["r", segDist(p, tr, br)],
  ];
  d.sort((x, y) => x[1] - y[1]);
  return d[0][0];
}

/** how far a point is from a box (0 = inside it) */
export function distToBox(b: ScreenBox, p: Pt): number {
  const dx = Math.max(b.left - p.x, 0, p.x - b.right);
  const dy = Math.max(b.top - p.y, 0, p.y - b.bottom);
  return Math.hypot(dx, dy);
}

export function distToPolyline(p: Pt, pts: Pt[]): number {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) best = Math.min(best, segDist(p, pts[i - 1], pts[i]));
  return best;
}

function bezier(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return { x: a * p0.x + b * p1.x + c * p2.x + d * p3.x, y: a * p0.y + b * p1.y + c * p2.y + d * p3.y };
}

/** an arrow, ready to be drawn (screen px) */
export interface LinkGeom {
  /** the line: an SVG path that stops where the head begins */
  d: string;
  /** the small filled triangle at the tip */
  head: string;
  /** the line, as points (for matching a tap against it, and for finding a place for its button bar) */
  pts: Pt[];
  /** the middle of the line */
  mid: Pt;
  /** the line's thickness */
  w: number;
}

/**
 * An arrow from `p0` (leaving its card through `s0`) to `p3` (arriving through `s3`), in screen px. Like a connector in a diagram tool it
 * leaves and arrives at right angles to the edges it is joined to, in a soft curve. An end with no side (the finger, while an arrow is
 * being drawn) simply arrives along the straight way.
 *
 * `zoom` is the board's zoom. How far the curve swings out is worked out in BOARD units (screen px ÷ zoom), so the line keeps exactly the
 * same shape however far the board is zoomed in or out — it only gets smaller with everything else. The line is thin; the head scales with
 * the board (never below a size that can still be seen).
 */
export function buildGeom(p0: Pt, s0: LinkSide | null, p3: Pt, s3: LinkSide | null, zoom: number, weight: LinkWeight = DEFAULT_LINK_WEIGHT): LinkGeom | null {
  const dist = Math.hypot(p3.x - p0.x, p3.y - p0.y);
  if (dist < 2) return null;
  const z = Math.max(0.05, zoom);
  // the head grows and shrinks with the board (so the whole arrow is a scaled copy of itself), down to a size that can still be seen;
  // the line is thin and only gets a little thinner
  const hs = clamp(z, 0.55, 1.25) * WEIGHT_HEAD[weight];
  const ws = clamp(0.5 + 0.5 * z, 0.75, 1.2) * WEIGHT_LINE[weight];
  const ux = (p3.x - p0.x) / dist;
  const uy = (p3.y - p0.y) / dist;
  const n0 = s0 ? NORMAL[s0] : { x: ux, y: uy };
  const n3 = s3 ? NORMAL[s3] : { x: -ux, y: -uy };

  /*
   * The control-point distances (how far each handle reaches along its normal) are worked out in BOARD units (screen ÷ zoom), so the curve
   * keeps exactly the same shape at every zoom. They depend on how the two ends face each other:
   *
   *   · "with the flow" (right→left, bottom→top): the line is an S or a straight shot — a moderate handle, proportional to the distance
   *     along the normal, makes a clean curve.
   *   · "across" (right→top, left→bottom …): one handle is horizontal, the other vertical — the handle along the CROSS axis (the axis
   *     perpendicular to its own normal) reaches further, so the curve turns smoothly without kinking.
   *   · "against the flow" (right→right, left→left, top→top …): the line has to swing out into a C or U — the handles are proportional to
   *     the PERPENDICULAR gap (how far apart the two ports are across the normal), so the loop is just wide enough to look natural.
   *   · close together: the handles shrink so the curve stays tight and never overshoots.
   *   · far apart: the handles grow, but never past a cap, so the curve does not balloon.
   */
  const dw = dist / z;
  const dot = n0.x * n3.x + n0.y * n3.y; // +1 = same direction (C/U), 0 = perpendicular, −1 = facing each other (S)
  // how much the gap runs WITH and ACROSS the start normal
  const along0 = ((p3.x - p0.x) * n0.x + (p3.y - p0.y) * n0.y) / z;
  const across0 = Math.abs((p3.x - p0.x) * (-n0.y) + (p3.y - p0.y) * n0.x) / z;
  const along3 = ((p0.x - p3.x) * n3.x + (p0.y - p3.y) * n3.y) / z;
  const across3 = Math.abs((p0.x - p3.x) * (-n3.y) + (p0.y - p3.y) * n3.x) / z;

  let k0w: number, k3w: number;

  if (dot > 0.5) {
    // ---- same direction: C / U shape — the handles swing out proportionally to the PERPENDICULAR gap between the two ports.
    // A left→left with cards stacked vertically: the cross distance is the vertical gap, so the loop swings left by ~40% of that.
    // The along distance adds a little so a port that is also offset along the normal gets a wider loop.
    const perp = across0; // (same for both since they face the same way)
    const base = clamp(perp * 0.42, 30, 130);
    const extra = clamp(Math.abs(along0) * 0.18, 8, 50);
    k0w = k3w = base + extra;
  } else if (dot < -0.5) {
    // ---- facing each other: S / straight — the handle is proportional to the distance along the normal (the "gap" between them).
    // When the target is BEHIND the start (along < 0), the line has to loop back: longer handles.
    if (along0 > 0) {
      const base = clamp(along0 * 0.42, 20, 140);
      k0w = base;
    } else {
      k0w = clamp(Math.abs(along0) * 0.35 + across0 * 0.3, 30, 150);
    }
    if (along3 > 0) {
      k3w = clamp(along3 * 0.42, 20, 140);
    } else {
      k3w = clamp(Math.abs(along3) * 0.35 + across3 * 0.3, 30, 150);
    }
  } else {
    // ---- perpendicular: L-shape — each handle reaches along its normal by a distance that depends on how far the gap extends
    // ACROSS that normal (the cross distance): so a right→top with a large horizontal gap but small vertical gap gets a long
    // start handle (to cover the horizontal run) and a short end handle.
    k0w = clamp(across0 * 0.5 + Math.max(0, along0) * 0.2, 24, 150);
    k3w = clamp(across3 * 0.5 + Math.max(0, along3) * 0.2, 24, 150);
    // when the target is BEHIND the start normal (e.g. right port but target is to the left), swing out more
    if (along0 < 0) k0w = Math.max(k0w, clamp(Math.abs(along0) * 0.45 + across0 * 0.2, 30, 150));
    if (along3 < 0) k3w = Math.max(k3w, clamp(Math.abs(along3) * 0.45 + across3 * 0.2, 30, 150));
  }

  // close together: handles shrink so the curve stays tight
  const maxK = dw * 0.82;
  k0w = Math.min(k0w, maxK);
  k3w = Math.min(k3w, maxK);

  const k0 = k0w * z;
  const k3 = k3w * z;
  const p1 = { x: p0.x + n0.x * k0, y: p0.y + n0.y * k0 };
  let p2 = { x: p3.x + n3.x * k3, y: p3.y + n3.y * k3 };

  // the head points the way the line is travelling when it arrives
  let tx = p3.x - p2.x;
  let ty = p3.y - p2.y;
  let tl = Math.hypot(tx, ty);
  if (tl < 0.5) {
    tx = p3.x - p1.x;
    ty = p3.y - p1.y;
    tl = Math.hypot(tx, ty) || 1;
  }
  tx /= tl;
  ty /= tl;
  const L = 9.5 * hs;
  const W = 8 * hs;
  const back = Math.min(L * 0.8, dist * 0.5);
  // the line stops inside the head, so that its end can never poke out past the sharp tip
  const end = { x: p3.x - tx * back, y: p3.y - ty * back };
  p2 = { x: p2.x - tx * back, y: p2.y - ty * back };

  const base = { x: p3.x - tx * L, y: p3.y - ty * L };
  const px = -ty;
  const py = tx;
  const c1 = { x: base.x + (px * W) / 2, y: base.y + (py * W) / 2 };
  const c2 = { x: base.x - (px * W) / 2, y: base.y - (py * W) / 2 };
  const f = (n: number) => Math.round(n * 100) / 100;

  const pts: Pt[] = [];
  const N = 30;
  for (let i = 0; i <= N; i++) pts.push(bezier(p0, p1, p2, end, i / N));
  pts.push(p3);

  return {
    d: `M${f(p0.x)} ${f(p0.y)}C${f(p1.x)} ${f(p1.y)} ${f(p2.x)} ${f(p2.y)} ${f(end.x)} ${f(end.y)}`,
    head: `M${f(p3.x)} ${f(p3.y)}L${f(c1.x)} ${f(c1.y)}L${f(c2.x)} ${f(c2.y)}Z`,
    pts,
    mid: bezier(p0, p1, p2, end, 0.5),
    w: 1.5 * ws,
  };
}

/** a line that is drawn on the screen */
export interface LinkShape {
  id: string;
  d: string;
  head: string;
  w: number;
  ink: string;
  dashed: boolean;
  selected: boolean;
  /** the arrow that is being drawn by a finger right now */
  preview?: boolean;
}

/** a dot on the edge of a card / group: the place an arrow is pulled from (`source`) or dropped on (`target`) */
export interface LinkHandle {
  key: string;
  side: LinkSide;
  x: number;
  y: number;
  /** world coordinates for perfect alignment */
  wx: number;
  wy: number;
  r: number;
  /** the dot is the colour of the selection line of the card / group it sits on */
  color: string;
  kind: "source" | "target";
  /** the arrow is being pulled from this dot right now */
  live: boolean;
}

/** the button bar that shows over a link when it has been tapped */
export interface LinkBarButton {
  kind: "trash" | "color" | "width" | "dash";
  x: number;
  y: number;
  r: number;
  on: boolean;
}

export interface LinkBar {
  id: string;
  buttons: LinkBarButton[];
  /** the colour circles; the one with no colour is the colour wheel (pick any colour) */
  swatches: { color: string | null; x: number; y: number; r: number }[];
  /** the colour the line is drawn in: the buttons are filled with it, like the buttons round a card are filled with the card's colour */
  fill: string;
  /** the line's own (stored) colour */
  color: string;
  dashed: boolean;
}
