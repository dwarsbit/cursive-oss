import { t } from "@scholarkit/i18n";
import { pageType, splitAtDividers, trimLines } from "@/slides/deck";

/**
 * A poster is a page whose front matter says `type: poster`. Its body
 * is the poster's columns, one after the other with a divider (`---`)
 * between them, as a presentation's slides are. A `##` heading starts
 * a section within a column. The front matter holds the sheet and the
 * header:
 *
 *     ---
 *     title: Nurses trust triage software more when it shows its reasons
 *     type: poster
 *     size: a1
 *     orientation: landscape
 *     color: plum
 *     text: small
 *     authors: Marit Visser, Aylin Kaya
 *     affiliation: Utrecht University
 *     event: ENC 2027, Lisbon
 *     ---
 *
 * Any Markdown tool reads it as one document.
 */

export type PosterSize = "a0" | "a1" | "a2" | "a3" | "in36x48";
export type PosterColor = "rust" | "plum" | "petrol" | "slate" | "ochre" | "ink";

export interface PosterSettings {
  size: PosterSize;
  landscape: boolean;
  color: PosterColor;
  /** Smaller text, for a poster that holds a lot. */
  small: boolean;
  /** A QR code in the header that opens the poster's page on the project's site. */
  qr: boolean;
  authors: string;
  affiliation: string;
  event: string;
}

/** The sheets, portrait, in millimetres. */
export const POSTER_SIZES: Array<{
  id: PosterSize;
  label: string;
  width: number;
  height: number;
}> = [
  { id: "a0", label: "A0", width: 841, height: 1189 },
  { id: "a1", label: "A1", width: 594, height: 841 },
  { id: "a2", label: "A2", width: 420, height: 594 },
  { id: "a3", label: "A3", width: 297, height: 420 },
  { id: "in36x48", label: "36 × 48 in", width: 914.4, height: 1219.2 },
];

/** The header colors: the Scholarkit colors, dark enough for white text. */
export const POSTER_COLORS: Array<{ id: PosterColor; label: string; color: string }> = [
  { id: "rust", label: t("Rust"), color: "#9a4a1c" },
  { id: "plum", label: t("Plum"), color: "#623e64" },
  { id: "petrol", label: t("Petrol"), color: "#0f5b62" },
  { id: "slate", label: t("Slate blue"), color: "#34508a" },
  { id: "ochre", label: t("Ochre"), color: "#8a6414" },
  { id: "ink", label: t("Ink"), color: "#26232a" },
];

export const DEFAULT_POSTER: PosterSettings = {
  size: "a0",
  landscape: false,
  color: "rust",
  small: false,
  qr: false,
  authors: "",
  affiliation: "",
  event: "",
};

/** A poster has two to four columns. */
export const MIN_COLUMNS = 2;
export const MAX_COLUMNS = 4;

export const isPoster = (page: { properties: string }) =>
  pageType(page.properties) === "poster";

// ---------- Front matter ----------

const lineOf = (key: string) => new RegExp(`^${key}:[ \\t]*(.*)$`);

/** A one-line value as YAML has it: quotes taken off. */
function unquote(value: string): string {
  const raw = value.trim();
  if (raw.startsWith('"')) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed === "string") return parsed;
    } catch {
      // Not JSON's kind of string: the text between the quotes.
    }
    return raw.replace(/^"|"$/g, "");
  }
  if (raw.startsWith("'") && raw.endsWith("'") && raw.length > 1) {
    return raw.slice(1, -1).replace(/''/g, "'");
  }
  return raw;
}

/** Text as a one-line YAML value: plain when that is safe, quoted otherwise. */
function quote(text: string): string {
  const plain =
    /^[\p{L}\p{N}]/u.test(text) &&
    !/: |:$| #|[\n\r\t"\\]/.test(text) &&
    !/^(?:true|false|null|yes|no|on|off|~)$/i.test(text) &&
    !/^[\d.+-]+$/.test(text);
  return plain ? text : JSON.stringify(text);
}

/** A property's value, "" when the front matter doesn't have it. */
export function readProperty(properties: string, key: string): string {
  for (const line of properties.split("\n")) {
    const match = lineOf(key).exec(line);
    if (match) return unquote(match[1]);
  }
  return "";
}

/**
 * The front matter with a property set, or taken out when `value` is null. Other lines stay.
 * A `plain` value, such as `true`, goes in as it is.
 */
export function setProperty(
  properties: string,
  key: string,
  value: string | null,
  plain = false,
): string {
  const lines = properties ? properties.split("\n") : [];
  const at = lines.findIndex((line) => lineOf(key).test(line));
  const one = value?.replace(/\s+/g, " ").trim() ?? "";
  const text = value === null ? null : `${key}: ${plain ? one : quote(one)}`;
  if (at >= 0) {
    if (text === null) lines.splice(at, 1);
    else lines[at] = text;
  } else if (text !== null) {
    lines.push(text);
  }
  return lines.join("\n");
}

const sizeOf = (value: string): PosterSize =>
  POSTER_SIZES.find((size) => size.id === value)?.id ?? DEFAULT_POSTER.size;
const colorOf = (value: string): PosterColor =>
  POSTER_COLORS.find((color) => color.id === value)?.id ?? DEFAULT_POSTER.color;

export function readPosterSettings(properties: string): PosterSettings {
  const read = (key: string) => readProperty(properties, key);
  return {
    size: sizeOf(read("size").toLowerCase()),
    landscape: read("orientation").toLowerCase() === "landscape",
    color: colorOf(read("color").toLowerCase()),
    small: read("text").toLowerCase() === "small",
    qr: read("qr").toLowerCase() === "true",
    authors: read("authors"),
    affiliation: read("affiliation"),
    event: read("event"),
  };
}

/** The front matter with the poster's settings in it. A setting left as it starts is left out. */
export function writePosterSettings(
  properties: string,
  settings: PosterSettings,
): string {
  let next = properties;
  const set = (key: string, value: string | null, plain = false) => {
    next = setProperty(next, key, value, plain);
  };
  set("size", settings.size === DEFAULT_POSTER.size ? null : settings.size);
  set("orientation", settings.landscape ? "landscape" : null);
  set("color", settings.color === DEFAULT_POSTER.color ? null : settings.color);
  set("text", settings.small ? "small" : null);
  set("qr", settings.qr ? "true" : null, true);
  for (const key of ["authors", "affiliation", "event"] as const) {
    const value = settings[key].trim();
    set(key, value ? value : null);
  }
  return next;
}

// ---------- The sheet ----------

/** A poster is laid out with this many units on its short side, then scaled to its sheet. */
export const SHORT_SIDE = 841;

/** The layout's width and height in units: the sheet's shape, at SHORT_SIDE across. */
export function posterLayout(settings: Pick<PosterSettings, "size" | "landscape">) {
  const sheet = POSTER_SIZES.find((size) => size.id === settings.size)!;
  const long = Math.round((SHORT_SIDE * sheet.height) / sheet.width);
  return settings.landscape
    ? { width: long, height: SHORT_SIDE }
    : { width: SHORT_SIDE, height: long };
}

/** The sheet in millimetres, the way round the poster is. */
export function posterSheet(settings: Pick<PosterSettings, "size" | "landscape">) {
  const sheet = POSTER_SIZES.find((size) => size.id === settings.size)!;
  return settings.landscape
    ? { width: sheet.height, height: sheet.width }
    : { width: sheet.width, height: sheet.height };
}

/** The smallest text on a poster, in layout units: captions, references and notes. */
export const SMALLEST_TEXT = 8;
/** How much smaller "smaller text" makes every size. */
export const SMALL_TEXT = 0.85;

/** The smallest text on the printed poster, in points. */
export function smallestPoints(settings: PosterSettings): number {
  const sheet = POSTER_SIZES.find((size) => size.id === settings.size)!;
  const millimetres =
    (SMALLEST_TEXT * (settings.small ? SMALL_TEXT : 1) * sheet.width) / SHORT_SIDE;
  return Math.round((millimetres * 72) / 25.4);
}

/**
 * About how far away text of this size can be read, in metres, to the
 * half metre: 24 pt from 1.5 m, 32 pt from 2 m.
 */
export const readableFrom = (points: number) =>
  Math.max(0.5, Math.round((points / 16) * 2) / 2);

// ---------- Columns ----------

/** A poster's body as its columns, each as Markdown. There is always at least one. */
export const readColumns = (markdown: string): string[] =>
  splitAtDividers(markdown).map(trimLines);

/** The columns as a poster's body. */
export const writeColumns = (columns: string[]): string =>
  `${columns.map((column) => column.trim()).join("\n\n---\n\n")}\n`;

/** The columns, as many as `count`: a new column is empty, and a column taken away joins the last one kept. */
export function withColumnCount(columns: string[], count: number): string[] {
  if (columns.length === count) return columns;
  if (columns.length < count) {
    return [...columns, ...Array<string>(count - columns.length).fill("")];
  }
  const kept = columns.slice(0, count - 1);
  const rest = columns
    .slice(count - 1)
    .map((column) => column.trim())
    .filter(Boolean)
    .join("\n\n");
  return [...kept, rest];
}

/** The file of a new poster: three columns with a heading or two each. */
export const NEW_POSTER = `---\ntype: poster\n---\n\n${writeColumns([
  `## ${t("Background")}\n\n## ${t("Method")}`,
  `## ${t("Results")}`,
  `## ${t("Conclusions")}\n\n## ${t("References")}`,
])}`;

/** Whether a file is a new, untouched poster. */
export const isNewPoster = (file: string) => file === NEW_POSTER;
