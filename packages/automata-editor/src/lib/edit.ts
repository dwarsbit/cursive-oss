import {
  BLANK,
  edgeKey,
  freshState,
  removeState,
  type AutomatonDoc,
  type FaTransition,
  type PdaTransition,
  type Point,
  type State,
  type TapeAction,
  type TmTransition,
} from "@scholarkit/automata";

export type Transition = FaTransition | PdaTransition | TmTransition;

/** The drawing's grid: states stand on it, so they line up. */
const GRID = 10;
export const snap = ({ x, y }: Point): Point => ({
  x: Math.round(x / GRID) * GRID,
  y: Math.round(y / GRID) * GRID,
});

/** A new state; the first one is the start. */
export function addState<D extends AutomatonDoc>(doc: D, at: Point) {
  const state: State = { ...freshState(doc.states), ...snap(at) };
  return {
    doc: { ...doc, states: [...doc.states, state], start: doc.start ?? state.id },
    id: state.id,
  };
}

export const changeState = <D extends AutomatonDoc>(
  doc: D,
  id: string,
  change: Partial<State>,
): D => ({
  ...doc,
  states: doc.states.map((state) =>
    state.id === id ? { ...state, ...change } : state,
  ),
});

/** The states moved from where they stood when the drag began. */
export const moveStates = <D extends AutomatonDoc>(
  doc: D,
  from: ReadonlyMap<string, Point>,
  dx: number,
  dy: number,
): D => ({
  ...doc,
  states: doc.states.map((state) => {
    const at = from.get(state.id);
    return at ? { ...state, ...snap({ x: at.x + dx, y: at.y + dy }) } : state;
  }),
});

export const removeStates = <D extends AutomatonDoc>(
  doc: D,
  ids: Iterable<string>,
): D => [...ids].reduce<D>(removeState, doc);

export const edgeTransitions = (doc: AutomatonDoc, key: string): Transition[] =>
  (doc.transitions as Transition[]).filter(({ from, to }) => edgeKey(from, to) === key);

/** Replaces everything on an arrow, in the place of the first; nothing removes the arrow. */
export function setEdge<D extends AutomatonDoc>(
  doc: D,
  key: string,
  next: readonly Transition[],
): D {
  const all = doc.transitions as Transition[];
  const on = ({ from, to }: Transition) => edgeKey(from, to) === key;
  const at = all.findIndex(on);
  const before = at < 0 ? all : all.slice(0, at);
  const after = at < 0 ? [] : all.slice(at).filter((transition) => !on(transition));
  return { ...doc, transitions: [...before, ...next, ...after] } as D;
}

const action = (): TapeAction => ({ read: BLANK, write: BLANK, move: "R" });

/** A transition that says as little as it can, to fill in. */
export function freshTransition(
  doc: AutomatonDoc,
  from: string,
  to: string,
): Transition {
  if (doc.kind === "fa") return { from, to, read: "" };
  if (doc.kind === "pda") return { from, to, read: "", pop: "", push: "" };
  return { from, to, tapes: Array.from({ length: doc.tapes }, action) };
}

/** An arrow between two states, unless there is one: then that one is the one to change. */
export function connect<D extends AutomatonDoc>(doc: D, from: string, to: string): D {
  const key = edgeKey(from, to);
  if (edgeTransitions(doc, key).length) return doc;
  return setEdge(doc, key, [freshTransition(doc, from, to)]);
}

/** Bends an arrow, or lets it find its own way again. */
export function setBend<D extends AutomatonDoc>(doc: D, key: string, bend?: number): D {
  const { [key]: _, ...others } = doc.bends ?? {};
  return { ...doc, bends: bend === undefined ? others : { ...others, [key]: bend } };
}

/** Another number of tapes: the last ones go, or new ones that stay blank come. */
export function setTapes<D extends AutomatonDoc & { kind: "tm" }>(
  doc: D,
  tapes: number,
): D {
  return {
    ...doc,
    tapes,
    transitions: doc.transitions.map((transition) => ({
      ...transition,
      tapes: Array.from(
        { length: tapes },
        (_, i): TapeAction =>
          transition.tapes[i] ?? { read: BLANK, write: BLANK, move: "S" },
      ),
    })),
  };
}
