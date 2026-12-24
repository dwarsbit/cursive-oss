import {
  boundsOf,
  padded,
  type Box,
  type Edge,
  type State,
} from "@scholarkit/automata";
import { useViewport } from "../lib/viewport";
import { Drawing, type Looks } from "./Drawing";
import { ZoomButtons } from "./ZoomButtons";

/** An automaton to look at: it can be moved and zoomed, not changed. */
export function Viewer({
  states,
  edges,
  start,
  looks,
  box,
  label,
}: {
  states: readonly State[];
  edges: readonly Edge[];
  start: string | null;
  looks?: Looks;
  /** Kept in view, when what is drawn grows step by step. */
  box?: Box;
  label: string;
}) {
  const { ref, view, fit, zoom, pan } = useViewport(
    box ?? padded(boundsOf(states, edges, start)),
  );
  const { x, y, k } = view;
  return (
    <>
      <svg
        ref={ref}
        className="drawing"
        role="img"
        aria-label={label}
        onPointerDown={pan}
      >
        <g transform={`translate(${x} ${y}) scale(${k})`}>
          <Drawing states={states} edges={edges} start={start} looks={looks} />
        </g>
      </svg>
      <ZoomButtons onZoom={zoom} onFit={() => fit()} />
    </>
  );
}
