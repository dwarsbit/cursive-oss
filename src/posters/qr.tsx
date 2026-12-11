import qrcode from "qrcode-generator";
import { t } from "@scholarkit/i18n";

/**
 * A poster's QR code: it opens the poster's page on the project's site.
 * The address names the page by its file, `<site>/_page/<path>`, and the
 * site sends the reader on to wherever the page is: a page's own address
 * changes with its title and with the other pages.
 */

/** The project's site, as far as a poster's QR code needs it. */
export interface PosterSite {
  /** The site's address, ending in a slash; the one it will have when it isn't published yet. */
  url: string;
  published: boolean;
}

/** The address a poster's QR code opens. */
export const posterLink = (site: PosterSite, path: string) =>
  `${site.url}_page/${path.split("/").map(encodeURIComponent).join("/")}`;

/** An address as people say it: without the scheme. */
export const shortLink = (url: string) => url.replace(/^https?:\/\//, "");

/**
 * A QR code's dark modules, as [column, row], with a quiet zone of four
 * around them. Medium error correction, so a scuffed print still reads.
 */
export function qrCells(text: string): {
  size: number;
  cells: Array<[number, number]>;
} {
  const code = qrcode(0, "M");
  code.addData(text, "Byte");
  code.make();
  const count = code.getModuleCount();
  const quiet = 4;
  const cells: Array<[number, number]> = [];
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (code.isDark(row, col)) cells.push([col + quiet, row + quiet]);
    }
  }
  return { size: count + quiet * 2, cells };
}

/** A QR code as one SVG path, one unit for each module. */
export function qrPath(text: string): { size: number; d: string } {
  const { size, cells } = qrCells(text);
  return { size, d: cells.map(([col, row]) => `M${col} ${row}h1v1h-1z`).join("") };
}

/** The QR code as an SVG picture. */
export function QrCode({ text, className }: { text: string; className?: string }) {
  const { size, d } = qrPath(text);
  return (
    <svg
      className={className}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={text}
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}

/** The QR code in a poster's header: on white, with what it does under it. */
export function PosterQr({ link }: { link: string }) {
  return (
    <div className="poster-qr">
      <QrCode text={link} />
      <span className="poster-qr-caption">{t("Scan to read it online")}</span>
    </div>
  );
}
