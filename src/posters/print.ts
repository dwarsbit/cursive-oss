import { t } from "@scholarkit/i18n";
import {
  POSTER_SIZES,
  posterLayout,
  posterSheet,
  SMALL_TEXT,
  SMALLEST_TEXT,
  type PosterSettings,
} from "./poster";

/**
 * How a poster leaves Cursive: the sheets it prints on, how big its
 * smallest text comes out on them, and which images print too coarse.
 */

/** A sheet a poster prints on, in millimetres, the way round the poster is. */
export interface PrintSize {
  id: string;
  /** The size alone, such as "A0 · 841 × 1189 mm". */
  name: string;
  label: string;
  width: number;
  height: number;
}

/** The smaller sheets a poster can be printed on to try it out. */
const TRY_SIZES = [
  ...POSTER_SIZES.filter((size) => /^a\d$/.test(size.id)),
  { id: "a4", label: "A4", width: 210, height: 297 },
];

/**
 * The sheets a poster prints on: its own size, then the smaller A sizes
 * for a test print. A smaller sheet scales the whole poster.
 */
export function printSizes(settings: Pick<PosterSettings, "size" | "landscape">) {
  const own = POSTER_SIZES.find((size) => size.id === settings.size)!;
  const turn = (size: { width: number; height: number }) =>
    settings.landscape
      ? { width: size.height, height: size.width }
      : { width: size.width, height: size.height };
  const way = settings.landscape ? t("landscape") : t("portrait");
  const sizes: PrintSize[] = [
    {
      id: own.id,
      name: `${own.label} · ${sizeText(own)}`,
      label: `${own.label} · ${sizeText(own)}, ${way}`,
      ...turn(own),
    },
  ];
  for (const size of TRY_SIZES) {
    if (size.id === own.id || size.width >= own.width) continue;
    const name = `${size.label} · ${sizeText(size)}`;
    sizes.push({
      id: size.id,
      name,
      label: t("{size}, to try it out", { size: name }),
      ...turn(size),
    });
  }
  return sizes;
}

const sizeText = (size: { id: string; width: number; height: number }) =>
  size.id === "in36x48" ? "914 × 1219 mm" : `${size.width} × ${size.height} mm`;

/**
 * How the poster's layout sits on a sheet: CSS pixels for each layout
 * unit, and the margins that center it when the shapes differ.
 */
export function fitOnSheet(
  settings: Pick<PosterSettings, "size" | "landscape">,
  sheet: { width: number; height: number },
) {
  const layout = posterLayout(settings);
  const px = 96 / 25.4;
  const scale = Math.min(
    (sheet.width * px) / layout.width,
    (sheet.height * px) / layout.height,
  );
  return {
    scale,
    left: (sheet.width * px - layout.width * scale) / 2,
    top: (sheet.height * px - layout.height * scale) / 2,
  };
}

/** Millimetres on the sheet for each layout unit. */
export function unitOnSheet(
  settings: Pick<PosterSettings, "size" | "landscape">,
  sheet: { width: number; height: number },
) {
  return (fitOnSheet(settings, sheet).scale * 25.4) / 96;
}

/** The smallest text on a sheet, in points. */
export function smallestOnSheet(
  settings: PosterSettings,
  sheet: { width: number; height: number },
): number {
  const millimetres =
    SMALLEST_TEXT * (settings.small ? SMALL_TEXT : 1) * unitOnSheet(settings, sheet);
  return Math.round((millimetres * 72) / 25.4);
}

/** Below this many dots per inch on paper, a print shop calls an image blurry. */
export const LOW_DPI = 150;

/** An image's dots per inch, from its pixels and how wide it prints. */
export const dpiOf = (pixels: number, millimetres: number) =>
  millimetres > 0 ? Math.round((pixels * 25.4) / millimetres) : Infinity;

/** The sheet of the poster's own size, as the PDF prints it. */
export const ownSheet = (settings: Pick<PosterSettings, "size" | "landscape">) => ({
  ...posterSheet(settings),
  margin: [0, 0, 0, 0] as [number, number, number, number],
});

/** The long side of a poster's picture, in pixels. */
export const PICTURE_SIDE = 3200;

/** A poster's picture: its pixels across and down. */
export function pictureSize(settings: Pick<PosterSettings, "size" | "landscape">) {
  const layout = posterLayout(settings);
  const scale = PICTURE_SIDE / Math.max(layout.width, layout.height);
  return {
    width: Math.round(layout.width * scale),
    height: Math.round(layout.height * scale),
    scale,
  };
}

/** The poster's sheet in inches, for PowerPoint, which takes slides up to 56 inches. */
export function slideInches(settings: Pick<PosterSettings, "size" | "landscape">) {
  const sheet = posterSheet(settings);
  return { width: sheet.width / 25.4, height: sheet.height / 25.4 };
}
