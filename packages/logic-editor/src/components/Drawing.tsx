import { svgMarks, type Picture } from "@scholarkit/logic";
import { useMemo } from "react";

const INK = "currentColor";

/** A picture of the engine on the page, in the page's own colors. */
export function Drawing({
  picture,
  label,
  scale = 1,
}: {
  picture: Picture;
  label: string;
  scale?: number;
}) {
  const { x, y, width, height } = picture.box;
  const marks = useMemo(
    () =>
      svgMarks(picture, {
        ink: INK,
        quiet: "var(--muted-foreground)",
        paper: "var(--background)",
        main: "var(--tint-soft)",
        against: "var(--bad-soft)",
      }),
    [picture],
  );
  return (
    <svg
      className="drawing"
      role="img"
      aria-label={label}
      viewBox={`${x} ${y} ${width} ${height}`}
      style={{ width: width * scale, height: height * scale }}
      // The engine wrote these marks and escaped the texts in them.
      dangerouslySetInnerHTML={{ __html: marks }}
    />
  );
}
