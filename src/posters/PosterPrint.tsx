import { cn } from "@scholarkit/editor/lib/cn";
import { PrintDoc } from "@/export/PrintDoc";
import type { Part } from "@/export/job";
import { POSTER_COLORS, posterLayout } from "./poster";
import { fitOnSheet } from "./print";
import { PosterQr } from "./qr";

/**
 * A poster as it goes out: its sheet with the header and the columns,
 * not editable. On a sheet of another size it is scaled to fit and
 * centered; without one it is drawn at its layout size, for PowerPoint,
 * a picture or the checks before printing.
 */
export function PosterPrint({
  part,
  sheet,
}: {
  part: Extract<Part, { kind: "poster" }>;
  /** The sheet in millimetres. */
  sheet?: { width: number; height: number };
}) {
  const { settings } = part;
  const layout = posterLayout(settings);
  const accent =
    POSTER_COLORS.find((color) => color.id === settings.color)?.color ??
    POSTER_COLORS[0].color;
  const fit = sheet ? fitOnSheet(settings, sheet) : { scale: 1, left: 0, top: 0 };
  const px = 96 / 25.4;
  const width = sheet ? sheet.width * px : layout.width;
  const height = sheet ? sheet.height * px : layout.height;
  return (
    <div
      className="print-poster-sheet"
      // A hair less than the sheet, so the print makes no second, empty sheet.
      style={{ width: Math.floor(width), height: Math.floor(height) - 1 }}
    >
      <div
        className={cn("poster-sheet", settings.small && "poster-small")}
        style={
          {
            width: layout.width,
            height: layout.height,
            left: fit.left,
            top: fit.top,
            transform: fit.scale === 1 ? undefined : `scale(${fit.scale})`,
            "--poster-accent": accent,
          } as React.CSSProperties
        }
      >
        <header className="poster-head">
          <div className="poster-head-text">
            <div className="poster-title">{part.title}</div>
            {settings.authors && (
              <div className="poster-authors">{settings.authors}</div>
            )}
            {(settings.affiliation || settings.event) && (
              <div className="poster-where">
                {settings.affiliation && <div>{settings.affiliation}</div>}
                {settings.event && <div>{settings.event}</div>}
              </div>
            )}
          </div>
          {part.qr && <PosterQr link={part.qr} />}
        </header>
        <div className="poster-columns">
          {part.columns.map((column, index) => (
            <div key={index} className="poster-column">
              <PrintDoc markdown={column} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
