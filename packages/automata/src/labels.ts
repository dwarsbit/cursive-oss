import { readRange } from "./jflap.js";
import { BLANK } from "./model.js";
import { joinSymbols } from "./geometry.js";

const EMPTY = new Set(["ε", "λ"]);

/**
 * What someone typed on a finite automaton's arrow, as its symbols: "0, 1" and "01" are 0 and 1,
 * "[a-c]" is a, b and c, ε or nothing at all is the empty word. A backslash keeps a comma, a
 * space or ε as a symbol.
 */
export function readSymbols(text: string): string[] {
  const found: string[] = [];
  const chars = [...text];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    const range = c === "[" ? readRange(chars.slice(i, i + 5).join("")) : null;
    if (range) {
      found.push(...range);
      i += 4;
    } else if (c === "\\" && chars[i + 1] !== undefined) found.push(chars[++i]);
    else if (EMPTY.has(c)) found.push("");
    else if (c !== "," && !/\s/.test(c)) found.push(c);
  }
  return found.length ? [...new Set(found)] : [""];
}

/** An arrow's symbols as text to change: what `readSymbols` reads back. */
export function writeSymbols(read: readonly string[]): string {
  const odd = read.filter((symbol) => /[,\\\s]/.test(symbol) || EMPTY.has(symbol));
  const plain = read.filter((symbol) => !odd.includes(symbol));
  return [
    ...(plain.length ? [joinSymbols(plain)] : []),
    ...odd.map((symbol) => `\\${symbol}`),
  ].join(", ");
}

/** One symbol from a field, where nothing and ε are the empty word. */
export const readOne = (text: string): string =>
  [...text.trim()].filter((c) => !EMPTY.has(c)).at(-1) ?? "";

/** The symbols of a stack from a field, such as AZ, without ε and spaces. */
export const readStack = (text: string): string =>
  [...text].filter((c) => !EMPTY.has(c) && !/\s/.test(c)).join("");

/** A cell from a field: nothing is the blank, and `!a` is anything but a. */
export function readCell(text: string, orNot = false): string {
  const chars = [...text.trim()];
  if (orNot && chars[0] === "!") return chars.length > 1 ? `!${chars.at(-1)}` : "!";
  return chars.at(-1) ?? BLANK;
}
