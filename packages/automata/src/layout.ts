import type { FaTransition, State } from "./model.js";

const ACROSS = 150;
const DOWN = 130;

interface Arranged {
  states: State[];
  start: string | null;
  transitions: ReadonlyArray<Pick<FaTransition, "from" | "to">>;
  bends?: Record<string, number>;
}

/**
 * Places the states in columns by how many arrows they are from the start, with the states of a
 * column ordered to follow the ones they come from. Arrows someone moved go back in place.
 */
export function arrange<D extends Arranged>(doc: D): D {
  const next = new Map<string, string[]>();
  const before = new Map<string, string[]>();
  for (const { from, to } of doc.transitions) {
    if (from === to) continue;
    next.set(from, [...(next.get(from) ?? []), to]);
    before.set(to, [...(before.get(to) ?? []), from]);
  }
  const column = new Map<string, number>();
  const walk = (from: string, at: number) => {
    column.set(from, at);
    const queue = [from];
    for (const id of queue)
      for (const to of next.get(id) ?? [])
        if (!column.has(to)) {
          column.set(to, column.get(id)! + 1);
          queue.push(to);
        }
  };
  if (doc.start !== null) walk(doc.start, 0);
  // States the start doesn't reach: their own parts, below in the first columns.
  for (const { id } of doc.states)
    if (!column.has(id) && !before.get(id)?.length) walk(id, 0);
  for (const { id } of doc.states) if (!column.has(id)) walk(id, 0);

  const columns: string[][] = [];
  for (const { id } of doc.states) (columns[column.get(id)!] ??= []).push(id);
  const row = new Map<string, number>();
  for (const ids of columns) {
    if (!ids) continue;
    const pull = (id: string) => {
      const rows = (before.get(id) ?? []).flatMap((from) => row.get(from) ?? []);
      return rows.length ? rows.reduce((sum, y) => sum + y, 0) / rows.length : 0;
    };
    const wanted = new Map(ids.map((id) => [id, pull(id)]));
    ids.sort((a, b) => wanted.get(a)! - wanted.get(b)!);
    ids.forEach((id, i) => row.set(id, i - (ids.length - 1) / 2));
  }
  return {
    ...doc,
    bends: {},
    states: doc.states.map((state) => ({
      ...state,
      x: 120 + column.get(state.id)! * ACROSS,
      y: 240 + row.get(state.id)! * DOWN,
    })),
  };
}
