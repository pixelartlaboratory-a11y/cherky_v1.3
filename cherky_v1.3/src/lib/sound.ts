/**
 * The sounds of the app. Every one is synthesised here, out of noise and a few soft sine tones — nothing is fetched, so a sound starts
 * the moment a finger lifts. They are all quiet on purpose, and made of paper and soft knocks, never of beeps:
 *
 *   page   a group's cards switching — the same light drop as a mark going on
 *   group  a new group being made — that drop again
 *   drop   a mark being put on (`pin`) — a light little drop, with a tiny rebound
 *   tap    every button — a very low, very light, muffled touch (`unpin` is one too)
 *   snap   the text-size slider holding on one of its three sizes — a small, soft latch
 *
 * The engine still names every moment that used to make a sound (it calls its `sound` hook): `play` answers the ones above and lets
 * the rest go by. The buttons are not named by the engine at all — `installButtonSounds` listens for them on the page.
 *
 * The switch is in the menu, under the Settings button, and remembers itself with `cholo:sound` (the storage keys keep their first
 * names, so a board saved by an earlier version is still found).
 */

export type Sfx =
  | "key"
  | "space"
  | "enter"
  | "back"
  | "shift"
  | "lang"
  | "paper"
  | "papers"
  | "hold"
  | "pin"
  | "unpin"
  /** a group's cards switching: the light drop */
  | "page"
  /** a new group made: the same light drop */
  | "group"
  /** a button touched */
  | "tap"
  /** the text-size slider latching on one of its sizes */
  | "snap";

const KEY = "cholo:sound";

/** the switch starts on: the sound was asked for */
function load(): boolean {
  try {
    return localStorage.getItem(KEY) !== "0";
  } catch {
    return true;
  }
}

let on = load();
const subs = new Set<() => void>();

/** is the sound on? */
export const isSoundOn = () => on;

/** put the sound on or off — the switch says so at once, and turning it ON answers with a touch, so you hear what you just enabled */
export function setSoundOn(v: boolean) {
  if (v === on) return;
  on = v;
  try {
    localStorage.setItem(KEY, v ? "1" : "0");
  } catch {
    /* (a private mode that will not store: the switch still works for this visit) */
  }
  for (const s of subs) s();
  if (v) play("tap");
}

/** the switch, flipped */
export const toggleSound = () => setSoundOn(!on);

/** subscribe to the switch (React's useSyncExternalStore) */
export function onSoundChange(fn: () => void) {
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
}

/* ---- the sounds themselves ------------------------------------------------------------------------------------ */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let hiss: AudioBuffer | null = null;
/** when a sound last played (performance.now): a button's own touch is not added to a sound that the press already made */
let lastPlayed = 0;

/** the audio context, made on the first sound (a tap, so it is allowed to start) — and the one volume everything goes through */
function audio(): AudioContext | null {
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!ctx) {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = 1;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** half a second of white noise: the grain every paper sound is cut from */
function noise(c: BaseAudioContext): AudioBuffer {
  if (!hiss) {
    const n = Math.floor(c.sampleRate * 0.6);
    hiss = c.createBuffer(1, n, c.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }
  return hiss;
}

/** `len` seconds of the noise from `t`, taken from a different place each time — no two pages sound exactly alike */
function grain(c: BaseAudioContext, t: number, len: number): AudioBufferSourceNode {
  const s = c.createBufferSource();
  s.buffer = noise(c);
  s.start(t, Math.random() * Math.max(0, s.buffer.duration - len - 0.02));
  s.stop(t + len);
  return s;
}

function filter(c: BaseAudioContext, type: BiquadFilterType, freq: number, q = 0.7): BiquadFilterNode {
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

/** a gain that swells to `peak` within `rise` seconds and fades to nothing by `len` */
function swell(c: BaseAudioContext, t: number, peak: number, rise: number, len: number): GainNode {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + rise);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  return g;
}

/** a soft sine tone that falls from `f0` to `f1` — the body of a knock */
function knock(c: AudioContext, out: AudioNode, t: number, f0: number, f1: number, peak: number, len: number, rise = 0.003) {
  const o = c.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + len * 0.6);
  const g = swell(c, t, peak, rise, len);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + len + 0.01);
}

/**
 * A light drop, for a mark going on: a small round tone that dips as it lands, a hint of glass in it, the faint touch of contact, and
 * a little rebound a moment later — something light let fall onto paper.
 */
/** A simple, common UI tick: a very short, clean pulse. */
function tick(c: BaseAudioContext, out: AudioNode, level = 0.04) {
  const t0 = c.currentTime;
  const osc = c.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(850, t0);
  osc.frequency.exponentialRampToValueAtTime(440, t0 + 0.03);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(level, t0 + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.035);
  osc.connect(g);
  g.connect(out);
  osc.start(t0);
  osc.stop(t0 + 0.04);
}



/** A button touched: very low, very light — a muffled little knock with the barest fingertip on it. */


/** A latch: the same soft knock, a little higher and tighter, with a crisper edge — a small magnet taking hold. */
function snap(c: AudioContext, out: AudioNode) {
  const t0 = c.currentTime;
  knock(c, out, t0, 330, 190, 0.04, 0.045, 0.002);
  const edge = grain(c, t0, 0.012);
  const hp = filter(c, "highpass", 2500);
  edge.connect(hp);
  hp.connect(swell(c, t0, 0.02, 0.001, 0.01)).connect(out);
}

/** which sound answers which name: the rest of the engine's names stay silent */
const VOICES: Partial<Record<Sfx, (c: AudioContext, out: AudioNode) => void>> = {
  // (a group's cards switching, and a new group being made: the same light drop — the person asked for it)
  page: (c, o) => tick(c, o, 0.035),
  group: (c, o) => tick(c, o, 0.04),
  pin: (c, o) => tick(c, o, 0.045),
  unpin: (c, o) => tick(c, o, 0.03),
  tap: (c, o) => tick(c, o, 0.025),
  snap,
};

/** the engine's `sound` hook: the switch is off, or the moment has no sound, and nothing is played */
export function play(k: Sfx) {
  if (!on) return;
  const voice = VOICES[k];
  if (!voice) return;
  const c = audio();
  if (!c || !master) return;
  lastPlayed = performance.now();
  voice(c, master);
}

/* ---- the buttons ----------------------------------------------------------------------------------------------- */

/** what counts as a button on the page */
const BUTTONS = 'button, [role="button"], [role="menuitem"], [role="menuitemcheckbox"], [role="switch"]';

/** the events that may start the audio (a phone only lets sound begin inside a touch) */
const UNLOCK = ["pointerdown", "pointerup", "touchend", "keydown"] as const;

/**
 * Every button of the app answers a press with `tap` — low and light — unless it has a sound of its own. It is decided AFTER the
 * press has been handled (the next turn of the event loop): a button that makes a sound itself (a mark, a new group, the sound
 * switch coming on) has played it by then, and the tap is not laid over it. A button can opt out with `data-nosound` (the
 * microphone: nothing is played into a voice that is being dictated).
 */
export function installButtonSounds(): () => void {
  const click = (e: MouseEvent) => {
    const el = (e.target as Element | null)?.closest?.(BUTTONS);
    if (!el || el.hasAttribute("disabled") || el.closest("[data-nosound]")) return;
    const since = performance.now();
    window.setTimeout(() => {
      if (lastPlayed < since) play("tap");
    }, 0);
  };
  const unlock = () => {
    if (on) audio();
    if (ctx?.state === "running") for (const ev of UNLOCK) document.removeEventListener(ev, unlock, true);
  };
  document.addEventListener("click", click, true);
  for (const ev of UNLOCK) document.addEventListener(ev, unlock, true);
  return () => {
    document.removeEventListener("click", click, true);
    for (const ev of UNLOCK) document.removeEventListener(ev, unlock, true);
  };
}
