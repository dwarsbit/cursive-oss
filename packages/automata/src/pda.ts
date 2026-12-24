import {
  STACK_START,
  symbols,
  type PdaDoc,
  type PdaTransition,
  type State,
} from "./model.js";

/** Where a pushdown automaton is: its state, how much it read and its stack, the top first. */
export interface PdaMoment {
  state: string;
  read: number;
  stack: string;
  /** The arrow that led here, by its place in the document; null at the start. */
  by: number | null;
}

/** A machine that loops comes back to where it was, so it never accepts and never stops. */
export type Verdict = "accepted" | "rejected" | "loops" | "unknown";

export interface PdaRun {
  /** Unknown: it was still going when we stopped looking. */
  verdict: Verdict;
  /** The way to accept the word, or else the way that read the most of it. */
  path: PdaMoment[];
}

const MOST_MOMENTS = 20_000;

/**
 * Tries every way through the automaton: the short ones first, and the ones that pile up a lot on
 * the stack later, as an automaton for a grammar can do that without end.
 */
export function runPda(doc: PdaDoc, word: string, most = MOST_MOMENTS): PdaRun {
  if (doc.start === null) return { verdict: "rejected", path: [] };
  const input = symbols(word);
  const accepting = new Set(doc.states.filter((s) => s.accept).map((s) => s.id));
  const from = new Map<string, Array<PdaTransition & { index: number }>>();
  doc.transitions.forEach((t, index) => {
    from.set(t.from, [...(from.get(t.from) ?? []), { ...t, index }]);
  });

  type Node = PdaMoment & { before: Node | null; steps: number };
  const start: Node = {
    state: doc.start,
    read: 0,
    stack: STACK_START,
    by: null,
    before: null,
    steps: 0,
  };
  const path = (node: Node): PdaMoment[] => {
    const nodes: PdaMoment[] = [];
    for (let at: Node | null = node; at; at = at.before) {
      const { state, read, stack, by } = at;
      nodes.push({ state, read, stack, by });
    }
    return nodes.reverse();
  };
  const seen = new Set<string>();
  /** What is left to try, by its steps and the size of its stack together. */
  const queue: Node[][] = [];
  const add = (node: Node) => (queue[node.steps + node.stack.length] ??= []).push(node);
  add(start);
  let best = start;
  for (let at = 0; at < queue.length;) {
    const node = queue[at]?.pop();
    if (!node) {
      at++;
      continue;
    }
    if (node.read > best.read) best = node;
    if (
      node.read === input.length &&
      (doc.acceptBy === "stack" ? node.stack === "" : accepting.has(node.state))
    )
      return { verdict: "accepted", path: path(node) };
    if (seen.size > most) return { verdict: "unknown", path: path(best) };
    for (const { to, read, pop, push, index } of from.get(node.state) ?? []) {
      if (read !== "" && read !== input[node.read]) continue;
      if (!node.stack.startsWith(pop)) continue;
      const next: Node = {
        state: to,
        read: node.read + (read === "" ? 0 : 1),
        stack: push + node.stack.slice(pop.length),
        by: index,
        before: node,
        steps: node.steps + 1,
      };
      const key = `${next.state}>${next.read}>${next.stack}`;
      if (seen.has(key)) continue;
      seen.add(key);
      add(next);
      at = Math.min(at, next.steps + next.stack.length);
    }
  }
  return { verdict: "rejected", path: path(best) };
}

/** Two arrows a pushdown automaton could both follow, or null when there is never a choice. */
export function pdaChoice(doc: PdaDoc): State | null {
  for (const state of doc.states) {
    const own = doc.transitions.filter((t) => t.from === state.id);
    for (const [i, a] of own.entries())
      for (const b of own.slice(i + 1)) {
        const read = a.read === "" || b.read === "" || a.read === b.read;
        const pop = a.pop.startsWith(b.pop) || b.pop.startsWith(a.pop);
        if (read && pop) return state;
      }
  }
  return null;
}
