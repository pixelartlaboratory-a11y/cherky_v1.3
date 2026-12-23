// Sending boards on: a board's Markdown file goes out as a FILE ATTACHMENT, never as the text of the board.
//   · where the device can share files (a phone, the future app) its own share sheet opens with the .md files in it — mail, Telegram,
//     WhatsApp … whatever is installed;
//   · everywhere else the .md files are saved to the device (a download), to be attached by hand, and the mail / Telegram links only say
//     which files to attach. The text of a board is never put in a message.

import { fileNameFor } from "./markdown";

export interface ShareItem {
  name: string;
  md: string;
}

/** the .md file names of the boards */
export const fileNames = (items: ShareItem[]): string[] => items.map((i) => fileNameFor(i.name));

/** the boards as .md files for the share sheet — null where this device cannot share files */
export function shareFiles(items: ShareItem[]): File[] | null {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function" || typeof navigator.canShare !== "function") return null;
  // (some browsers only take a few kinds of file: a .md that is declared as plain text goes through where "markdown" does not)
  for (const type of ["text/markdown", "text/plain"]) {
    const files = items.map((i) => new File([i.md], fileNameFor(i.name), { type }));
    try {
      if (navigator.canShare({ files })) return files;
    } catch {
      /* the next kind */
    }
  }
  return null;
}

/** opens the share sheet. Closing it without choosing anything is not an error. */
export async function nativeShare(files: File[], title: string): Promise<void> {
  try {
    await navigator.share({ files, title });
  } catch (e) {
    if ((e as { name?: string })?.name === "AbortError") return;
    throw e;
  }
}

/**
 * Send the boards on, as files: the device's own share sheet pops up with the boards' .md files in it.
 * Resolves to true when the sheet took them (or was closed without choosing). false = this device cannot share files — the caller then
 * saves them with `downloadFiles`. (The sheet has to be opened straight from the tap: nothing is awaited before it.)
 */
export async function shareBoards(items: ShareItem[]): Promise<boolean> {
  if (!items.length) return false;
  const files = shareFiles(items);
  if (!files) return false;
  try {
    await nativeShare(files, items.length === 1 ? items[0].name : "cherky");
    return true;
  } catch {
    return false;
  }
}

/** saves the boards' .md files to the device (one after the other: a browser asks only once whether several downloads are allowed) */
export function downloadFiles(items: ShareItem[]): void {
  items.forEach((i, k) => {
    window.setTimeout(() => {
      const url = URL.createObjectURL(new Blob([i.md], { type: "text/markdown" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = fileNameFor(i.name);
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    }, k * 250);
  });
}

/** a new mail: only the name of the file to attach (a link cannot carry a file, and the board's text is not sent) */
export const mailHref = (items: ShareItem[]) =>
  `mailto:?subject=${encodeURIComponent(items.length === 1 ? items[0].name : "cherky")}&body=${encodeURIComponent(`${fileNames(items).join("\n")}\n`)}`;

/** Telegram's own "choose a chat" page, with the name of the file to attach */
export const telegramHref = (items: ShareItem[]) => `https://t.me/share/url?url=%20&text=${encodeURIComponent(fileNames(items).join(", "))}`;
