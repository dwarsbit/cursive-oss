import {
  arrowHead,
  CHAR,
  edgePath,
  LINE,
  nameSize,
  noteAt,
  RADIUS,
  START_ARROW,
  type Edge,
  type State,
} from "@scholarkit/automata";
import type { ReactNode } from "react";
import { expressionMath, nameMath } from "../lib/math";
import { SvgMath } from "./Maths";

/** Letters as wide as `CHAR` on average, so a label has the room it needs. */
const LABEL = 17.5;

export interface Looks {
  /** The states filled in: where a run is, or what a step is about. */
  on?: ReadonlySet<string>;
  /** The arrows drawn heavy, by `edgeKey`. */
  hot?: ReadonlySet<string>;
  /** Not there yet: dashed. */
  ghosts?: ReadonlySet<string>;
  /** Selected in the editor. */
  picked?: ReadonlySet<string>;
}

interface Handlers {
  /** Makes states and arrows reachable by keyboard, with a name for a screen reader. */
  stateName?: (state: State) => string;
  edgeName?: (edge: Edge) => string;
}

/** The states and arrows of an automaton, inside an SVG. */
export function Drawing({
  states,
  edges,
  start,
  looks = {},
  handlers,
  children,
}: {
  states: readonly State[];
  edges: readonly Edge[];
  start: string | null;
  looks?: Looks;
  handlers?: Handlers;
  children?: ReactNode;
}) {
  const { on, hot, ghosts, picked } = looks;
  const cls = (base: string, key: string) =>
    [
      base,
      on?.has(key) && "is-on",
      hot?.has(key) && "is-hot",
      ghosts?.has(key) && "is-ghost",
      picked?.has(key) && "is-picked",
    ]
      .filter(Boolean)
      .join(" ");
  return (
    <>
      {edges.map((edge) => {
        const wide = hot?.has(edge.key) ? 12 : 9;
        const before = edge.controls.at(-1) ?? edge.start;
        return (
          <g
            key={edge.key}
            className={cls("edge", edge.key)}
            data-edge={edge.key}
            {...(handlers?.edgeName && {
              tabIndex: 0,
              role: "button",
              "aria-label": handlers.edgeName(edge),
            })}
          >
            <path className="edge-hit" d={edgePath(edge)} />
            <path className="edge-line" d={edgePath(edge)} />
            <polygon
              className="edge-head"
              points={arrowHead(edge.end, before, wide)
                .map(({ x, y }) => `${x},${y}`)
                .join(" ")}
            />
          </g>
        );
      })}
      {states.map((state) => {
        const { x, y } = state;
        const note = state.note ? noteAt(state, edges) : null;
        return (
          <g
            key={state.id}
            className={cls("state", state.id)}
            data-state={state.id}
            {...(handlers?.stateName && {
              tabIndex: 0,
              role: "button",
              "aria-label": handlers.stateName(state),
            })}
          >
            {state.id === start && (
              <>
                <path
                  className="edge-line"
                  d={`M${x - RADIUS - START_ARROW} ${y}H${x - RADIUS - 3}`}
                />
                <polygon
                  className="edge-head"
                  points={arrowHead({ x: x - RADIUS, y }, { x: x - RADIUS - 9, y })
                    .map((p) => `${p.x},${p.y}`)
                    .join(" ")}
                />
              </>
            )}
            <circle className="state-ring" cx={x} cy={y} r={RADIUS} />
            {state.accept && (
              <circle className="state-inner" cx={x} cy={y} r={RADIUS - 5} />
            )}
            <SvgMath
              className="state-name"
              pieces={nameMath(state.name)}
              x={x}
              y={y}
              size={nameSize(state.name) * ([...state.name].length < 4 ? 1.45 : 1.15)}
            />
            {note && (
              <SvgMath
                className={`state-note ${state.note!.startsWith("{") ? "" : "is-words"}`}
                // A set of states, or words such as “group 1”.
                pieces={
                  state.note!.startsWith("{")
                    ? nameMath(state.note!)
                    : [{ text: state.note! }]
                }
                x={note.x}
                y={note.y}
                size={state.note!.startsWith("{") ? 15 : 12.5}
              />
            )}
          </g>
        );
      })}
      {/* Labels last: on top of every line that crosses them. */}
      {edges.map((edge) => {
        const width = Math.max(...edge.lines.map((line) => [...line].length)) * CHAR;
        const height = edge.lines.length * LINE;
        return (
          <g
            key={edge.key}
            className={cls("edge-label", edge.key)}
            data-edge={edge.key}
          >
            <rect
              x={edge.label.x - width / 2 - 4}
              y={edge.label.y - height / 2 - 1}
              width={width + 8}
              height={height + 2}
              rx={5}
            />
            {edge.lines.map((line, i) => (
              <SvgMath
                key={i}
                pieces={expressionMath(line)}
                x={edge.label.x}
                y={edge.label.y + (i - (edge.lines.length - 1) / 2) * LINE}
                size={LABEL}
              />
            ))}
          </g>
        );
      })}
      {children}
    </>
  );
}
