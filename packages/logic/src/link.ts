import { strFromU8, strToU8, unzlibSync, zlibSync } from "fflate";
import type { Doc } from "./model.js";
import { readDoc } from "./read.js";

/** A document as the end of a link: the whole of it, so nothing is kept on a server. */
export function toLink(doc: Doc): string {
  const bytes = zlibSync(strToU8(JSON.stringify(doc)), { level: 9 });
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

/** The most text a link can unpack to. */
const MOST = 1_000_000;

/** The document in a link, or null when it isn't one of ours or was cut short. */
export function fromLink(link: string): Doc | null {
  try {
    const text = atob(link.replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(text, (c) => c.charCodeAt(0));
    // A buffer of a fixed size: a small link can't unpack to more.
    const json = strFromU8(unzlibSync(bytes, { out: new Uint8Array(MOST) }));
    return readDoc(JSON.parse(json));
  } catch {
    return null;
  }
}
