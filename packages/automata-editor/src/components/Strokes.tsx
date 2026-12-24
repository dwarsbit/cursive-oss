import { AREA_INK, lookAt, type Point, type Turtle } from "@scholarkit/automata";
import { useMemo } from "react";

const path = (points: readonly Point[]) =>
  `M${points.map(({ x, y }) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L")}`;

/** The lines and areas of an L-system, inside an SVG. */
export function Strokes({ turtle, width }: { turtle: Turtle; width: number }) {
  const { strokes, areas } = turtle;
  // One path for each depth: far fewer elements than lines.
  const paths = useMemo(() => {
    const byDepth = new Map<number, string[]>();
    for (const { points, depth } of strokes) {
      const own = byDepth.get(depth);
      if (own) own.push(path(points));
      else byDepth.set(depth, [path(points)]);
    }
    return [...byDepth]
      .sort(([a], [b]) => b - a)
      .map(([depth, parts]) => ({ depth, d: parts.join("") }));
  }, [strokes]);
  const filled = useMemo(() => areas.map((area) => `${path(area)}Z`), [areas]);
  return (
    <>
      {filled.map((d, i) => (
        <path key={`area ${i}`} className="is-filled" d={d} opacity={AREA_INK} />
      ))}
      {paths.map(({ depth, d }) => {
        const look = lookAt(depth, width);
        return <path key={depth} d={d} strokeWidth={look.width} opacity={look.ink} />;
      })}
    </>
  );
}
