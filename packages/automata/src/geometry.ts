import {
  alphabet,
  BLANK,
  EPSILON,
  edgeKey,
  type AutomatonDoc,
  type FaTransition,
  type PdaTransition,
  type State,
  type TmTransition,
} from "./model.js";

/** The radius of a state. */
export const RADIUS = 28;
/** Half the height and the width of a character of an arrow's label. */
export const LINE = 18;
export const CHAR = 8.4;

export interface Point {
  x: number;
  y: number;
}

/** All the arrows from one state to another, drawn as one with a label for each. */
export interface Edge {
  key: string;
  from: string;
  to: string;
  lines: string[];
  /** The places of its transitions in the document. */
  transitions: number[];
  loop: boolean;
  /** The curve: its ends on the circles, and its control points. */
  start: Point;
  controls: Point[];
  end: Point;
  label: Point;
}

/** A finite automaton's label on one line, with four or more symbols in a row as `[a-z]`. */
export function joinSymbols(read: readonly string[]): string {
  const parts: string[] = [];
  const sorted = [...read].sort((a, b) =>
    a === "" ? -1 : b === "" ? 1 : a.codePointAt(0)! - b.codePointAt(0)!,
  );
  const inARow = /[0-9A-Za-z]/;
  for (let i = 0; i < sorted.length;) {
    let j = i;
    while (
      inARow.test(sorted[j]) &&
      sorted[j + 1]?.codePointAt(0) === sorted[j].codePointAt(0)! + 1 &&
      inARow.test(sorted[j + 1])
    )
      j++;
    if (j - i >= 3) parts.push(`[${sorted[i]}-${sorted[j]}]`);
    else parts.push(...sorted.slice(i, j + 1).map((symbol) => symbol || EPSILON));
    i = j + 1;
  }
  return parts.join(", ");
}

const orEmpty = (text: string) => text || EPSILON;

export const pdaLabel = ({ read, pop, push }: PdaTransition): string =>
  `${orEmpty(read)}, ${orEmpty(pop)} → ${orEmpty(push)}`;

export const tmLabel = ({ tapes }: TmTransition): string =>
  tapes
    .map(({ read, write, move }) => `${read || BLANK} → ${write || BLANK}, ${move}`)
    .join(" ; ");

/** The lines on the arrow for these transitions. */
export function labelLines(
  doc: AutomatonDoc,
  transitions: AutomatonDoc["transitions"],
): string[] {
  if (doc.kind === "fa")
    return [joinSymbols((transitions as FaTransition[]).map((t) => t.read))];
  if (doc.kind === "pda") return (transitions as PdaTransition[]).map(pdaLabel);
  return (transitions as TmTransition[]).map(tmLabel);
}

/** An arrow to place: what it says is already decided. */
export interface Arrow {
  from: string;
  to: string;
  lines: string[];
  transitions: number[];
}

/** An automaton's arrows, those between the same two states together. */
export function arrowsOf(doc: AutomatonDoc): Arrow[] {
  const groups = new Map<string, number[]>();
  doc.transitions.forEach(({ from, to }, index) => {
    const key = edgeKey(from, to);
    groups.set(key, [...(groups.get(key) ?? []), index]);
  });
  return [...groups].map(([key, transitions]) => {
    const [from, to] = key.split(">");
    const own = transitions.map((index) => doc.transitions[index]);
    return {
      from,
      to,
      transitions,
      lines: labelLines(doc, own as AutomatonDoc["transitions"]),
    };
  });
}

/** Up, down, right and left, in degrees, y down: where an arrow to its own state can stick out. */
const LOOPS = [-90, 90, 0, 180];
/** With a note, which is drawn under a state, down comes last. */
const LOOPS_WITH_NOTE = [-90, 0, 180, 90];

const widthOf = (lines: readonly string[]) =>
  Math.max(...lines.map((line) => [...line].length)) * CHAR;

/** Where every arrow and its label goes. */
export function placeEdges(
  states: readonly State[],
  arrows: readonly Arrow[],
  start: string | null,
  bends: Readonly<Record<string, number>> = {},
): Edge[] {
  const byId = new Map(states.map((state) => [state.id, state]));
  const keys = new Set(arrows.map(({ from, to }) => edgeKey(from, to)));
  return arrows.flatMap(({ from, to, lines, transitions }): Edge[] => {
    const a = byId.get(from);
    const b = byId.get(to);
    if (!a || !b) return [];
    const key = edgeKey(from, to);
    const edge = { key, from, to, lines, transitions };
    if (from === to) {
      const angle = bends[key] ?? loopAngle(a, arrows, byId, start);
      return [{ ...edge, ...loopAt(a, angle, lines) }];
    }
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    // To the left of the way the arrow goes, which is up for an arrow to the right.
    const normal = { x: (b.y - a.y) / length, y: -(b.x - a.x) / length };
    const bend = bends[key] ?? autoBend(a, b, states, keys.has(edgeKey(to, from)));
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const control = {
      x: middle.x + normal.x * bend * 2,
      y: middle.y + normal.y * bend * 2,
    };
    const from1 = toward(a, control, RADIUS);
    const to1 = toward(b, control, RADIUS);
    const side = bend < 0 ? -1 : 1;
    const half = { x: widthOf(lines) / 2, y: (lines.length * LINE) / 2 };
    // As far from the line as the label is thick in that direction.
    const away =
      Math.min(
        Math.abs(normal.x) * half.x + Math.abs(normal.y) * half.y,
        Math.hypot(half.x, half.y),
      ) + 4;
    const top = curveAt([from1, control, to1], 0.5);
    const label = {
      x: top.x + normal.x * side * away,
      y: top.y + normal.y * side * away,
    };
    return [
      { ...edge, loop: false, start: from1, controls: [control], end: to1, label },
    ];
  });
}

const toward = (from: Point, to: Point, distance: number): Point => {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return {
    x: from.x + ((to.x - from.x) / length) * distance,
    y: from.y + ((to.y - from.y) / length) * distance,
  };
};

/** Curved when there is an arrow back, or when another state is in the way. */
function autoBend(a: State, b: State, states: readonly State[], back: boolean): number {
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const blocked = states.some((state) => {
    if (state === a || state === b) return false;
    const along =
      ((state.x - a.x) * (b.x - a.x) + (state.y - a.y) * (b.y - a.y)) / length;
    const beside =
      ((state.x - a.x) * (b.y - a.y) - (state.y - a.y) * (b.x - a.x)) / length;
    return along > 0 && along < length && Math.abs(beside) < RADIUS + 10;
  });
  if (blocked) return Math.min(110, 46 + length / 9);
  return back ? 20 : 0;
}

/** The side of a state with the fewest arrows. */
function loopAngle(
  state: State,
  arrows: readonly Arrow[],
  byId: ReadonlyMap<string, State>,
  start: string | null,
): number {
  const angles = arrows.flatMap(({ from, to }) => {
    if (from === to || (from !== state.id && to !== state.id)) return [];
    const other = byId.get(from === state.id ? to : from);
    if (!other) return [];
    return (Math.atan2(other.y - state.y, other.x - state.x) * 180) / Math.PI;
  });
  if (start === state.id) angles.push(180);
  const room = (angle: number) =>
    Math.min(180, ...angles.map((other) => apart(angle, other)));
  const sides = state.note ? LOOPS_WITH_NOTE : LOOPS;
  return sides.find((angle) => room(angle) > 50) ?? sides[0];
}

const apart = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

function loopAt(state: State, angle: number, lines: readonly string[]) {
  const at = (degrees: number, distance: number): Point => ({
    x: state.x + Math.cos((degrees * Math.PI) / 180) * distance,
    y: state.y + Math.sin((degrees * Math.PI) / 180) * distance,
  });
  const far = at(angle, 1);
  const out = { x: far.x - state.x, y: far.y - state.y };
  const away =
    RADIUS +
    39 +
    Math.abs(out.x) * (widthOf(lines) / 2) +
    Math.abs(out.y) * ((lines.length * LINE) / 2);
  return {
    loop: true,
    start: at(angle - 27, RADIUS),
    controls: [at(angle - 38, RADIUS + 64), at(angle + 38, RADIUS + 64)],
    end: at(angle + 27, RADIUS),
    label: at(angle, away),
  };
}

/** The bend of an arrow whose middle is at a point, for dragging it there. */
export function bendTo(a: Point, b: Point, point: Point): number {
  if (a === b)
    return Math.round((Math.atan2(point.y - a.y, point.x - a.x) * 180) / Math.PI);
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const bend =
    ((point.x - middle.x) * (b.y - a.y) - (point.y - middle.y) * (b.x - a.x)) / length;
  // Close to straight snaps to straight.
  return Math.abs(bend) < 6 ? 0 : Math.round(bend);
}

export function edgesOf(doc: AutomatonDoc): Edge[] {
  return placeEdges(doc.states, arrowsOf(doc), doc.start, doc.bends);
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The box around everything drawn. */
export function boundsOf(
  states: readonly State[],
  edges: readonly Edge[],
  start: string | null,
): Box {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  const add = (x: number, y: number, dx = 0, dy = dx) => {
    left = Math.min(left, x - dx);
    right = Math.max(right, x + dx);
    top = Math.min(top, y - dy);
    bottom = Math.max(bottom, y + dy);
  };
  for (const state of states) {
    add(state.x, state.y, RADIUS + 2);
    if (state.id === start) add(state.x - RADIUS - START_ARROW, state.y);
    if (state.note) {
      const { x, y } = noteAt(state, edges);
      add(x, y, ([...state.note].length * NOTE_CHAR) / 2, 9);
    }
  }
  for (const edge of edges) {
    add(
      edge.label.x,
      edge.label.y,
      widthOf(edge.lines) / 2,
      (edge.lines.length * LINE) / 2,
    );
    const all = [edge.start, ...edge.controls, edge.end];
    for (let t = 0; t <= 1; t += 0.1) {
      const { x, y } = curveAt(all, t);
      add(x, y, 2);
    }
  }
  if (left > right) return { x: 0, y: 0, width: 0, height: 0 };
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** Where a state's note goes, as the direction from the state. */
export type NoteSide = "below" | "above" | "below right" | "below left";

/** Under the state, or above it when only what is under it is in the way, or else beside that. */
export function noteSide(state: State, edges: readonly Edge[]): NoteSide {
  const ends = edges.flatMap((edge) => [
    ...(edge.from === state.id ? [edge.start] : []),
    ...(edge.to === state.id ? [edge.end] : []),
  ]);
  const taken = (test: (x: number, y: number) => boolean) =>
    ends.filter((end) => test((end.x - state.x) / RADIUS, (end.y - state.y) / RADIUS))
      .length;
  if (!taken((_, y) => y > 0.75)) return "below";
  if (!taken((_, y) => y < -0.75)) return "above";
  const [right, left] = [
    taken((x, y) => x > 0.3 && y > 0),
    taken((x, y) => x < -0.3 && y > 0),
  ];
  return right <= left ? "below right" : "below left";
}

/** The middle of a state's note. */
export function noteAt(state: State, edges: readonly Edge[]): Point {
  const side = noteSide(state, edges);
  if (side === "above") return { x: state.x, y: state.y - RADIUS - 16 };
  if (side === "below") return { x: state.x, y: state.y + RADIUS + 16 };
  const away = 26 + ([...(state.note ?? "")].length * NOTE_CHAR) / 2;
  return {
    x: state.x + (side === "below right" ? away : -away),
    y: state.y + RADIUS + 12,
  };
}

/** The width of a character of a note. */
const NOTE_CHAR = 7.4;

/** The length of the arrow that points at the start. */
export const START_ARROW = 40;

/** A point on a curve through its control points. */
export function curveAt(points: readonly Point[], t: number): Point {
  let left = [...points];
  while (left.length > 1)
    left = left.slice(1).map((point, i) => ({
      x: left[i].x + (point.x - left[i].x) * t,
      y: left[i].y + (point.y - left[i].y) * t,
    }));
  return left[0];
}

/** An arrow's line as an SVG path. */
export function edgePath({ start, controls, end }: Edge): string {
  const at = ({ x, y }: Point) => `${round(x)} ${round(y)}`;
  return `M${at(start)}${controls.length === 2 ? "C" : "Q"}${[...controls, end].map(at).join(" ")}`;
}

export const round = (value: number, digits = 2): number =>
  Math.round(value * 10 ** digits) / 10 ** digits;

/** The columns of the transition table: the alphabet, and ε when it is used. */
export function columnsOf(doc: AutomatonDoc): string[] {
  if (doc.kind === "tm") return alphabet(doc);
  const empty = (doc.transitions as FaTransition[]).some(({ read }) => read === "");
  return [...alphabet(doc), ...(empty ? [""] : [])];
}
