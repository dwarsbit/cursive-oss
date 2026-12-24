import {
  alphabet,
  letterName,
  newId,
  symbols,
  TooLarge,
  type FaDoc,
  type FaTransition,
  type State,
} from "./model.js";
import { arrange } from "./layout.js";

type Ids = ReadonlySet<string>;

/** Where each state goes on each symbol: "" for the empty word. */
export type Moves = Map<string, Map<string, string[]>>;

export function movesOf(transitions: readonly FaTransition[]): Moves {
  const moves: Moves = new Map();
  for (const { from, read, to } of transitions) {
    let own = moves.get(from);
    if (!own) moves.set(from, (own = new Map()));
    const targets = own.get(read);
    if (!targets) own.set(read, [to]);
    else if (!targets.includes(to)) targets.push(to);
  }
  return moves;
}

/** The states, and every state they reach without reading. */
export function closure(moves: Moves, from: Iterable<string>): Set<string> {
  const reached = new Set(from);
  for (const state of reached)
    for (const next of moves.get(state)?.get("") ?? []) reached.add(next);
  return reached;
}

export function step(moves: Moves, from: Ids, symbol: string): Set<string> {
  const reached = new Set<string>();
  for (const state of from)
    for (const next of moves.get(state)?.get(symbol) ?? []) reached.add(next);
  return closure(moves, reached);
}

/** The states a finite automaton is in after each symbol of the word: one set more than symbols. */
export function runFa(doc: FaDoc, word: string): Array<Set<string>> {
  const moves = movesOf(doc.transitions);
  let states = closure(moves, doc.start === null ? [] : [doc.start]);
  const run = [states];
  for (const symbol of symbols(word)) run.push((states = step(moves, states, symbol)));
  return run;
}

export function acceptsFa(doc: FaDoc, word: string): boolean {
  const end = runFa(doc, word).at(-1)!;
  return doc.states.some((state) => state.accept && end.has(state.id));
}

/** Why an automaton isn't deterministic, or null when it is. */
export type Choice =
  { why: "empty"; state: string } | { why: "choice"; state: string; symbol: string };

export function choiceIn(doc: FaDoc): Choice | null {
  const moves = movesOf(doc.transitions);
  for (const { id } of doc.states)
    for (const [symbol, targets] of moves.get(id) ?? []) {
      if (symbol === "") return { why: "empty", state: id };
      if (targets.length > 1) return { why: "choice", state: id, symbol };
    }
  return null;
}

const MOST_STATES = 256;

export interface SubsetStep {
  from: string;
  symbol: string;
  /** Null when no state has an arrow on the symbol. */
  to: string | null;
  /** The target is a state the DFA didn't have yet. */
  isNew: boolean;
  /** Where each of the states goes, before the arrows without a symbol. */
  moves: Array<{ from: string; to: string[] }>;
  /** Reached after that, through arrows without a symbol only. */
  through: string[];
}

export interface Subsets {
  dfa: FaDoc;
  /** The states of the automaton each DFA state stands for, in the automaton's order. */
  sets: Record<string, string[]>;
  symbols: string[];
  steps: SubsetStep[];
}

/** The subset construction: a DFA that accepts the same words. */
export function toDfa(doc: FaDoc): Subsets {
  const moves = movesOf(doc.transitions);
  const read = alphabet(doc);
  const order = doc.states.map((state) => state.id);
  const nameOf = new Map(doc.states.map((state) => [state.id, state.name]));
  const accepting = new Set(doc.states.filter((s) => s.accept).map((s) => s.id));
  const inOrder = (set: Ids) => order.filter((id) => set.has(id));

  const states: State[] = [];
  const transitions: FaTransition[] = [];
  const sets: Record<string, string[]> = {};
  const steps: SubsetStep[] = [];
  const known = new Map<string, string>();
  const add = (set: Ids): { id: string; isNew: boolean } => {
    const members = inOrder(set);
    const key = members.join(">");
    const old = known.get(key);
    if (old) return { id: old, isNew: false };
    if (states.length >= MOST_STATES) throw new TooLarge();
    const id = `s${states.length}`;
    known.set(key, id);
    sets[id] = members;
    states.push({
      id,
      name: letterName(states.length),
      x: 0,
      y: 0,
      accept: members.some((member) => accepting.has(member)),
      note: `{${members.map((member) => nameOf.get(member)).join(", ")}}`,
    });
    return { id, isNew: true };
  };

  if (doc.start !== null) add(closure(moves, [doc.start]));
  // `states` grows while it is walked: each new state gets its turn.
  for (const { id: from } of states) {
    for (const symbol of read) {
      const own = sets[from].map((member) => ({
        from: member,
        to: moves.get(member)?.get(symbol) ?? [],
      }));
      const direct = new Set(own.flatMap((move) => move.to));
      const all = closure(moves, direct);
      const target = all.size ? add(all) : null;
      if (target) transitions.push({ from, to: target.id, read: symbol });
      steps.push({
        from,
        symbol,
        to: target?.id ?? null,
        isNew: target?.isNew ?? false,
        moves: own,
        through: inOrder(all).filter((id) => !direct.has(id)),
      });
    }
  }
  const dfa = arrange<FaDoc>({
    kind: "fa",
    id: newId(),
    name: doc.name,
    states,
    start: states[0]?.id ?? null,
    transitions,
    words: doc.words,
  });
  return { dfa, sets, symbols: read, steps };
}

/** Without the states no word reaches. */
export function reachable(doc: FaDoc): FaDoc {
  const moves = movesOf(doc.transitions);
  const seen = new Set(doc.start === null ? [] : [doc.start]);
  for (const state of seen)
    for (const targets of moves.get(state)?.values() ?? [])
      for (const target of targets) seen.add(target);
  return {
    ...doc,
    states: doc.states.filter((state) => seen.has(state.id)),
    transitions: doc.transitions.filter((t) => seen.has(t.from) && seen.has(t.to)),
  };
}

export type MinimizeStep =
  | { why: "unreachable"; states: string[]; groups: string[][] }
  | { why: "accept"; groups: string[][] }
  | {
      why: "split";
      /** The group that falls apart, on this symbol, into the parts. */
      group: string[];
      symbol: string;
      parts: string[][];
      groups: string[][];
    };

export interface Minimized {
  dfa: FaDoc;
  steps: MinimizeStep[];
  /** The groups the smallest DFA has a state for. */
  sets: Record<string, string[]>;
}

/** Stands for "nowhere" while the groups are compared; never a state's id. */
export const NOWHERE = "";

/** The smallest DFA that accepts the same words as a deterministic automaton. */
export function minimize(doc: FaDoc): Minimized {
  const used = reachable(doc);
  const moves = movesOf(used.transitions);
  const read = alphabet(used);
  const steps: MinimizeStep[] = [];
  const unreachable = doc.states
    .filter((state) => !used.states.includes(state))
    .map((state) => state.id);

  const accepting = used.states.filter((s) => s.accept).map((s) => s.id);
  const others = used.states.filter((s) => !s.accept).map((s) => s.id);
  // Missing arrows go to a state that never accepts, so it takes part too.
  const complete = used.states.every((s) =>
    read.every((symbol) => moves.get(s.id)?.has(symbol)),
  );
  if (!complete) others.push(NOWHERE);
  if (unreachable.length)
    steps.push({
      why: "unreachable",
      states: unreachable,
      groups: [used.states.map((state) => state.id)],
    });
  let groups = [accepting, others].filter((group) => group.length > 0);
  steps.push({ why: "accept", groups });

  const target = (state: string, symbol: string) =>
    state === NOWHERE ? NOWHERE : (moves.get(state)?.get(symbol)?.[0] ?? NOWHERE);
  const split = () => {
    const groupOf = new Map(groups.flatMap((group, i) => group.map((id) => [id, i])));
    for (const group of groups) {
      if (group.length < 2) continue;
      for (const symbol of read) {
        const parts = new Map<number, string[]>();
        for (const id of group) {
          const to = groupOf.get(target(id, symbol))!;
          parts.set(to, [...(parts.get(to) ?? []), id]);
        }
        if (parts.size > 1) return { group, symbol, parts: [...parts.values()] };
      }
    }
    return null;
  };
  for (let found = split(); found; found = split()) {
    const { group, parts } = found;
    groups = groups.flatMap((other) => (other === group ? parts : [other]));
    steps.push({ why: "split", ...found, groups });
  }

  // The states in the order a reader meets them, without the one for the missing arrows.
  const first = new Map(used.states.map((state, index) => [state.id, index]));
  const kept = groups
    .filter((group) => !group.includes(NOWHERE) || group.includes(used.start ?? "none"))
    .map((group) => group.filter((id) => id !== NOWHERE))
    .sort((a, b) => first.get(a[0])! - first.get(b[0])!);
  const start = kept.findIndex((group) => group.includes(used.start ?? "none"));
  if (start > 0) kept.unshift(...kept.splice(start, 1));
  const idOf = new Map(kept.flatMap((group, i) => group.map((id) => [id, `s${i}`])));
  const byId = new Map(used.states.map((state) => [state.id, state]));
  const states = kept.map((group, i): State => {
    const names = group.map((id) => byId.get(id)!.name);
    return {
      id: `s${i}`,
      name: letterName(i),
      x: 0,
      y: 0,
      accept: byId.get(group[0])!.accept,
      note: `{${names.join(", ")}}`,
    };
  });
  const transitions: FaTransition[] = [];
  kept.forEach((group, i) => {
    for (const symbol of read) {
      const to = idOf.get(target(group[0], symbol));
      if (to) transitions.push({ from: `s${i}`, to, read: symbol });
    }
  });
  const dfa = arrange<FaDoc>({
    kind: "fa",
    id: newId(),
    name: doc.name,
    states,
    start: kept.length ? (idOf.get(used.start ?? "none") ?? null) : null,
    transitions,
    words: doc.words,
  });
  return {
    dfa,
    steps,
    sets: Object.fromEntries(kept.map((group, i) => [`s${i}`, group])),
  };
}

export type Comparison =
  | { same: true; /** Checked up to this length only. */ upTo?: number }
  | {
      same: false;
      word: string;
      /** The one that accepts it. */ by: "first" | "second";
    };

/** Whether two finite automata accept the same words, with a shortest word they disagree on. */
export function compareFa(first: FaDoc, second: FaDoc): Comparison {
  const sides = [first, second].map((doc) => ({
    moves: movesOf(doc.transitions),
    accepting: new Set(doc.states.filter((s) => s.accept).map((s) => s.id)),
    start: doc.start === null ? [] : [doc.start],
  }));
  const read = [...new Set([...alphabet(first), ...alphabet(second)])].sort();
  const queue = [{ sets: sides.map((s) => closure(s.moves, s.start)), word: "" }];
  const seen = new Set<string>();
  for (const { sets, word } of queue) {
    const [a, b] = sets.map((set, i) =>
      [...set].some((state) => sides[i].accepting.has(state)),
    );
    if (a !== b) return { same: false, word, by: a ? "first" : "second" };
    for (const symbol of read) {
      const next = sets.map((set, i) => step(sides[i].moves, set, symbol));
      const key = next.map((set) => [...set].sort().join(">")).join("|");
      if (seen.has(key)) continue;
      if (seen.size > 20_000) throw new TooLarge();
      seen.add(key);
      queue.push({ sets: next, word: word + symbol });
    }
  }
  return { same: true };
}
