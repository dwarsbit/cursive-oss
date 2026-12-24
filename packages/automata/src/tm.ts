import type { Verdict } from "./pda.js";
import { BLANK, symbols, type State, type TapeAction, type TmDoc } from "./model.js";

export interface Tape {
  /** The cells the machine has been at, and the word. */
  cells: string[];
  /** The cell under the head: from 0, always one of the cells. */
  head: number;
}

export interface TmMoment {
  state: string;
  tapes: Tape[];
  by: number | null;
}

export interface TmRun {
  verdict: Verdict;
  path: TmMoment[];
}

const MOST_MOMENTS = 10_000;

/** Whether an action goes with a cell: `~` reads anything, `!a` anything but a. */
export function readsCell(read: string, cell: string): boolean {
  if (read === "~") return true;
  if (read.length > 1 && read.startsWith("!")) return cell !== read.slice(1);
  return read === cell;
}

function act(tape: Tape, { write, move }: TapeAction): Tape {
  let { cells, head } = tape;
  if (write !== "~" && write !== cells[head]) {
    cells = [...cells];
    cells[head] = write;
  }
  if (move === "R") {
    head++;
    if (head === cells.length) cells = [...cells, BLANK];
  } else if (move === "L") {
    if (head === 0) cells = [BLANK, ...cells];
    else head--;
  }
  return cells === tape.cells && head === tape.head ? tape : { cells, head };
}

/** The tapes without the blanks around what is written, to tell two moments apart. */
function keyOf(moment: TmMoment): string {
  const tapes = moment.tapes.map(({ cells, head }) => {
    let first = 0;
    let last = cells.length - 1;
    while (first < head && cells[first] === BLANK) first++;
    while (last > head && cells[last] === BLANK) last--;
    return `${head - first}:${cells.slice(first, last + 1).join("")}`;
  });
  return `${moment.state}>${tapes.join(">")}`;
}

/**
 * Runs a Turing machine on a word, on its first tape. It accepts as soon as it is in an accepting
 * state, and rejects when no arrow goes with the cells under its heads.
 */
export function runTm(doc: TmDoc, word: string, most = MOST_MOMENTS): TmRun {
  if (doc.start === null) return { verdict: "rejected", path: [] };
  const accepting = new Set(doc.states.filter((s) => s.accept).map((s) => s.id));
  const input = symbols(word);
  type Node = TmMoment & { before: Node | null; depth: number };
  const start: Node = {
    state: doc.start,
    tapes: Array.from({ length: doc.tapes }, (_, i) => ({
      cells: i === 0 && input.length ? input : [BLANK],
      head: 0,
    })),
    by: null,
    before: null,
    depth: 0,
  };
  const path = (node: Node): TmMoment[] => {
    const nodes: TmMoment[] = [];
    for (let at: Node | null = node; at; at = at.before)
      nodes.push({ state: at.state, tapes: at.tapes, by: at.by });
    return nodes.reverse();
  };
  const seen = new Set([keyOf(start)]);
  const queue = [start];
  let longest = start;
  let loops = false;
  for (const node of queue) {
    if (node.depth > longest.depth) longest = node;
    if (accepting.has(node.state)) return { verdict: "accepted", path: path(node) };
    if (queue.length > most) return { verdict: "unknown", path: path(longest) };
    doc.transitions.forEach((t, index) => {
      if (t.from !== node.state) return;
      if (!t.tapes.every(({ read }, i) => readsCell(read, cellAt(node.tapes[i]))))
        return;
      const next: Node = {
        state: t.to,
        tapes: node.tapes.map((tape, i) => act(tape, t.tapes[i])),
        by: index,
        before: node,
        depth: node.depth + 1,
      };
      const key = keyOf(next);
      // Back where it was: it never stops this way, and never accepts either.
      if (seen.has(key)) {
        loops = true;
        return;
      }
      seen.add(key);
      queue.push(next);
    });
  }
  return { verdict: loops ? "loops" : "rejected", path: path(longest) };
}

const cellAt = (tape: Tape) => tape.cells[tape.head];

/** What is written on a tape, without the blanks around it. */
export const written = (tape: Tape): string =>
  tape.cells.join("").replace(new RegExp(`^${BLANK}+|${BLANK}+$`, "g"), "");

/** A state with two arrows that can go with the same cells, or null. */
export function tmChoice(doc: TmDoc): State | null {
  const overlap = (a: string, b: string) =>
    a === "~" ||
    b === "~" ||
    (a.length > 1 ? b.length > 1 || readsCell(a, b) : readsCell(b, a));
  for (const state of doc.states) {
    const own = doc.transitions.filter((t) => t.from === state.id);
    for (const [i, a] of own.entries())
      for (const b of own.slice(i + 1))
        if (a.tapes.every((action, tape) => overlap(action.read, b.tapes[tape].read)))
          return state;
  }
  return null;
}
