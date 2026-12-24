import { branch, labelOf, padded, placeTree, type Parse } from "@scholarkit/automata";
import { useMemo } from "react";
import { symbolMath } from "../lib/math";
import { useViewport } from "../lib/viewport";
import { SvgMath } from "./Maths";
import { ZoomButtons } from "./ZoomButtons";

/** A parse tree as far as a step has built it. Every symbol has its final place from the start. */
export function ParseTree({
  parse,
  step,
  label,
}: {
  parse: Pick<Parse, "nodes" | "roots">;
  step: number;
  label: string;
}) {
  const { nodes, roots } = parse;
  const { at, box } = useMemo(() => placeTree(nodes, roots), [nodes, roots]);
  const { ref, view, fit, zoom, pan } = useViewport(padded(box), { buttons: "bottom" });
  const { x, y, k } = view;
  const shown = [...at].filter(([id]) => nodes[id].born <= step);
  return (
    <>
      <svg
        ref={ref}
        className="drawing tree"
        role="img"
        aria-label={label}
        onPointerDown={pan}
      >
        <g transform={`translate(${x} ${y}) scale(${k})`}>
          {shown.flatMap(([id, place]) =>
            nodes[id].children
              .filter((child) => nodes[child].born <= step)
              .map((child) => {
                const [from, to] = branch(place, at.get(child)!);
                return <path key={child} d={`M${from.x} ${from.y}L${to.x} ${to.y}`} />;
              }),
          )}
          {shown.map(([id, place]) => {
            const node = nodes[id];
            const text = labelOf(node);
            const width = [...text].length * 9.5 + 16;
            return (
              <g
                key={id}
                data-look={
                  node.done === step ? "now" : node.done > step ? "next" : undefined
                }
              >
                <rect
                  x={place.x - width / 2}
                  y={place.y - 13}
                  width={width}
                  height={26}
                  rx={7}
                />
                <SvgMath
                  pieces={symbolMath(text)}
                  x={place.x}
                  y={place.y}
                  size={18.5}
                />
              </g>
            );
          })}
        </g>
      </svg>
      <ZoomButtons onZoom={zoom} onFit={() => fit()} />
    </>
  );
}
