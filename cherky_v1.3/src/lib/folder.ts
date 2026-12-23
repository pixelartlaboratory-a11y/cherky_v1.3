// The storage folder: a folder on the device that holds every board as a plain .md file.
//
// Where the browser has the File System Access API (Chrome, Edge — on a computer) the person links a folder once; it is remembered (in the
// browser's own small database) and every board is written there, quietly, whenever it is saved. A folder that already holds boards made
// earlier can be linked as well: its boards are loaded. Everywhere else a folder can only be read once (the boards in it are loaded).
// A file on the device is never deleted by the app, and a note that was not made by cherky is never read as a board nor written over.

import { useSyncExternalStore } from "react";
import type { Engine } from "./engine";
import { forgetFolder, recallFolder, rememberFolder } from "./handles";
import { fileNameFor, markdownToBoard } from "./markdown";

type Permission = "granted" | "denied" | "prompt";

interface FileLike {
  getFile(): Promise<File>;
  createWritable(): Promise<{ write(data: string): Promise<void>; close(): Promise<void> }>;
}
interface EntryLike {
  kind: "file" | "directory";
  name: string;
  getFile?: () => Promise<File>;
}
/** the part of a FileSystemDirectoryHandle that is used here */
export interface DirLike {
  kind: "directory";
  name: string;
  getFileHandle(name: string, o?: { create?: boolean }): Promise<FileLike>;
  removeEntry?(name: string): Promise<void>;
  values(): AsyncIterable<EntryLike>;
  isSameEntry?(other: unknown): Promise<boolean>;
  queryPermission?(d: { mode: "read" | "readwrite" }): Promise<Permission>;
  requestPermission?(d: { mode: "read" | "readwrite" }): Promise<Permission>;
}

export interface FolderStatus {
  /** this browser can keep a folder linked */
  supported: boolean;
  /** the name of the linked folder (null = none) */
  name: string | null;
  /** a folder is linked, but the browser wants the person to allow it again */
  needsAccess: boolean;
}
/** what an action says to the person: an English text (for `t()`) and what fills its {placeholders} */
export interface FolderResult {
  ok: boolean;
  key: string;
  vars?: Record<string, string | number>;
}

const NAME = "cherky:folder:name";
const MAP = "cherky:folder:files";

const picker = () => (window as unknown as { showDirectoryPicker?: (o?: unknown) => Promise<DirLike> }).showDirectoryPicker;

/** the picker needs a secure page that is not inside a frame */
export function canPickFolder(): boolean {
  try {
    return typeof window !== "undefined" && window.isSecureContext && window.self === window.top && typeof picker() === "function";
  } catch {
    return false;
  }
}

const readName = (): string | null => {
  try {
    return localStorage.getItem(NAME) || null;
  } catch {
    return null;
  }
};

/* the state, shared by the whole app ------------------------------------------------------------------------------------------- */

let dir: DirLike | null = null;
let status: FolderStatus = { supported: canPickFolder(), name: readName(), needsAccess: !!readName() };
const subs = new Set<() => void>();

function set(next: Partial<FolderStatus>) {
  status = { ...status, ...next };
  subs.forEach((f) => f());
}

/** a component that shows the folder calls this: it renders again when the folder changes */
export function useFolder(): FolderStatus {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => status,
    () => status,
  );
}

/** the boards of the app changed (loaded from a folder): lists that show them read them again */
const announce = () => window.dispatchEvent(new Event("cherky:boards"));

/** the folder may be written to right now (`ask`: ask the person if it has to — only works right after a tap or a key) */
async function access(d: DirLike, ask: boolean): Promise<boolean> {
  try {
    if (!d.queryPermission) return true;
    if ((await d.queryPermission({ mode: "readwrite" })) === "granted") return true;
    return ask && !!d.requestPermission && (await d.requestPermission({ mode: "readwrite" })) === "granted";
  } catch {
    return false;
  }
}

/** the app starts: the folder of the last visit is found again (it may have to be allowed again before anything is written to it) */
export async function restoreFolder(): Promise<void> {
  if (!status.name) return;
  const h = await recallFolder<DirLike>();
  if (!h) {
    set({ needsAccess: true });
    return;
  }
  dir = h;
  set({ name: h.name, needsAccess: !(await access(h, false)) });
}

/* which file belongs to which board -------------------------------------------------------------------------------------------- */

type FileMap = Record<string, { file: string; title: string }>;

function readMap(): FileMap {
  try {
    const m = JSON.parse(localStorage.getItem(MAP) ?? "{}");
    return m && typeof m === "object" && !Array.isArray(m) ? (m as FileMap) : {};
  } catch {
    return {};
  }
}
function writeMap(m: FileMap) {
  try {
    localStorage.setItem(MAP, JSON.stringify(m));
  } catch {
    /* ignore */
  }
}

/** a board is thrown away: its file stays in the folder, but the link between them is let go */
export function forgetBoardFile(id: string) {
  const m = readMap();
  if (!(id in m)) return;
  delete m[id];
  writeMap(m);
}

/* reading and writing --------------------------------------------------------------------------------------------------------- */

const isMarkdown = (name: string) => /\.(md|markdown)$/i.test(name);

async function exists(d: DirLike, name: string): Promise<boolean> {
  try {
    await d.getFileHandle(name);
    return true;
  } catch {
    return false;
  }
}

async function writeText(d: DirLike, name: string, text: string) {
  const h = await d.getFileHandle(name, { create: true });
  const w = await h.createWritable();
  await w.write(text);
  await w.close();
}

async function readMarkdown(d: DirLike): Promise<{ name: string; text: string }[]> {
  const out: { name: string; text: string }[] = [];
  for await (const e of d.values()) {
    if (e.kind !== "file" || !isMarkdown(e.name) || !e.getFile) continue;
    try {
      out.push({ name: e.name, text: await (await e.getFile()).text() });
    } catch {
      /* a file that cannot be read is left out */
    }
  }
  return out;
}

/** a file name that no other board uses and that does not lie on a file of the folder that is not ours */
async function uniqueName(d: DirLike, wanted: string, map: FileMap, id: string): Promise<string> {
  const stem = wanted.replace(/\.md$/i, "");
  for (let i = 1; i < 500; i++) {
    const cand = i === 1 ? wanted : `${stem} (${i}).md`;
    const lower = cand.toLowerCase();
    if (Object.entries(map).some(([bid, e]) => bid !== id && e.file.toLowerCase() === lower)) continue;
    if (map[id]?.file === cand || !(await exists(d, cand))) return cand;
  }
  return `${stem}-${Date.now()}.md`;
}

async function save(id: string, title: string, md: string) {
  const d = dir;
  if (!d) return;
  if (!(await access(d, false))) {
    if (!status.needsAccess) set({ needsAccess: true });
    return;
  }
  try {
    const map = readMap();
    const was = map[id];
    // (a board keeps its file; only a board that has been renamed gets a new one — and the old one goes away)
    const file = was && was.title === title ? was.file : await uniqueName(d, fileNameFor(title), map, id);
    await writeText(d, file, md);
    if (was && was.file !== file) await d.removeEntry?.(was.file).catch(() => undefined);
    map[id] = { file, title };
    writeMap(map);
  } catch {
    if (!(await access(d, false))) set({ needsAccess: true });
  }
}

let chain: Promise<void> = Promise.resolve();

/** a board was saved: its file in the folder is written again (one at a time, in the order they came). Nothing happens without a folder. */
export function saveBoard(id: string, title: string, md: string): Promise<void> {
  if (!dir) return Promise.resolve();
  chain = chain.then(() => save(id, title, md)).catch(() => undefined);
  return chain;
}

/** every board of the app that has no file in the folder yet is written there */
async function syncAll(engine: Engine) {
  const map = readMap();
  for (const m of engine.boards()) {
    if (m.cards === 0 && m.name === "Untitled") continue;
    if (map[m.id]?.title === m.name) continue;
    const f = engine.markdownOf(m.id);
    if (f) await saveBoard(m.id, f.name, f.md);
  }
  await chain;
}

/** boards made by cherky are loaded from the files (a file that was loaded already is not loaded twice) */
function importFiles(engine: Engine, files: { name: string; text: string }[], linked: boolean): number {
  const before = engine.boardId;
  const map = readMap();
  const have = new Set(Object.values(map).map((e) => e.file.toLowerCase()));
  // (a folder that is only read once has no file names to go by: a board with the same title and the same number of cards is the same board)
  const known = linked ? null : new Set(engine.boards().map((m) => `${m.name}|${m.cards}`));
  let n = 0;
  for (const f of files) {
    if (have.has(f.name.toLowerCase())) continue;
    const r = markdownToBoard(f.text, f.name);
    if (!r || r.plain) continue; // (an ordinary note is not a board of ours)
    const sig = `${r.title.trim().slice(0, 60)}|${r.data.cards.length}`;
    if (known?.has(sig)) continue;
    engine.importBoard(r.title, r.data);
    if (linked) map[engine.boardId] = { file: f.name, title: engine.boardName };
    have.add(f.name.toLowerCase());
    known?.add(sig);
    n++;
  }
  if (linked) writeMap(map);
  // (the board that was open stays the open one)
  if (n && engine.boardId !== before) engine.openBoard(before);
  if (n) announce();
  return n;
}

const loaded = (n: number): FolderResult => (n === 1 ? { ok: true, key: "Loaded 1 board from the folder." } : { ok: true, key: "Loaded {n} boards from the folder.", vars: { n } });

/* what the person can do ------------------------------------------------------------------------------------------------------- */

/**
 * Links a folder: the person chooses it, it is remembered, and every board is written there from now on.
 * `existing`: the folder already holds boards — they are loaded first. null = the person closed the chooser.
 */
export async function linkFolder(engine: Engine, mode: "new" | "existing"): Promise<FolderResult | null> {
  const pick = picker();
  if (!canPickFolder() || !pick) return { ok: false, key: "Your browser can't keep a folder linked — try Chrome or Edge on a computer." };
  let h: DirLike;
  try {
    // (the chooser of the device opens where documents live: it has its own "new folder" button, so a folder can be made right there)
    h = await pick.call(window, { id: "cherky", mode: "readwrite", startIn: "documents" });
  } catch (e) {
    if ((e as { name?: string })?.name === "AbortError") return null;
    return { ok: false, key: "Folder access was not allowed." };
  }
  if (!(await access(h, true))) return { ok: false, key: "Folder access was not allowed." };
  // (another folder has other files: what was known about the files of the last one is let go)
  const same = !!dir && typeof dir.isSameEntry === "function" && (await dir.isSameEntry(h).catch(() => false));
  if (!same) writeMap({});
  dir = h;
  await rememberFolder(h);
  try {
    localStorage.setItem(NAME, h.name);
  } catch {
    /* ignore */
  }
  set({ name: h.name, needsAccess: false });
  let n = 0;
  if (mode === "existing") {
    try {
      n = importFiles(engine, await readMarkdown(h), true);
    } catch {
      return { ok: false, key: "Could not read that folder." };
    }
  }
  await syncAll(engine);
  if (mode === "existing") return n === 0 ? { ok: true, key: "That folder has no boards yet — yours will be saved there." } : loaded(n);
  return { ok: true, key: "Folder linked — your boards are saved there." };
}

/** the folder is allowed again (or, when this browser has lost it, chosen again) */
export async function reconnectFolder(engine: Engine): Promise<FolderResult | null> {
  if (!dir) return linkFolder(engine, "existing");
  if (!(await access(dir, true))) return { ok: false, key: "Folder access was not allowed." };
  set({ needsAccess: false });
  await syncAll(engine);
  return { ok: true, key: "Folder linked — your boards are saved there." };
}

/** the folder is let go: the boards stay in the browser, the files stay in the folder */
export async function unlinkFolder(): Promise<FolderResult> {
  dir = null;
  writeMap({});
  try {
    localStorage.removeItem(NAME);
  } catch {
    /* ignore */
  }
  await forgetFolder();
  set({ name: null, needsAccess: false });
  return { ok: true, key: "Folder unlinked — your boards stay in this browser." };
}

/** a browser that cannot keep a folder linked can still read one, once: the boards in it are loaded */
export async function loadFolderFiles(engine: Engine): Promise<FolderResult | null> {
  const files = await new Promise<{ name: string; text: string }[] | null>((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.setAttribute("webkitdirectory", "");
    input.style.display = "none";
    const done = (v: { name: string; text: string }[] | null) => {
      input.remove();
      resolve(v);
    };
    input.addEventListener("change", async () => {
      const chosen = [...(input.files ?? [])].filter((f) => isMarkdown(f.name));
      try {
        done(await Promise.all(chosen.map(async (f) => ({ name: f.name, text: await f.text() }))));
      } catch {
        done([]);
      }
    });
    input.addEventListener("cancel", () => done(null));
    document.body.appendChild(input);
    input.click();
  });
  if (!files) return null;
  const n = importFiles(engine, files, false);
  return n === 0 ? { ok: false, key: "No boards were found in that folder." } : loaded(n);
}
