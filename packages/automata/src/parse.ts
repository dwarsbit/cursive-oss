import {
  endOf,
  firstOf,
  isContextFree,
  setsOf,
  type Rule,
  type Rules,
  type Sets,
} from "./grammar.js";
import { TooLarge, type Parser } from "./model.js";
import type { Verdict } from "./pda.js";
import { rewrite } from "./rewrite.js";

/** One symbol of a parse tree, with the step it appears at and the step it is dealt with. */
export interface TreeNode {
  symbol: string;
  variable: boolean;
  children: number[];
  born: number;
  /** When a variable is replaced or a terminal is read; never, for what a failed parse leaves. */
  done: number;
}

/** What a parser does next. `on` is the symbol it looks at. */
export type Act =
  | { do: "expand"; rule: number; on: string | null }
  | { do: "match"; on: string }
  | { do: "shift"; on: string; state: number }
  | { do: "reduce"; rule: number; on: string; state: number }
  | {
      do: "cell";
      from: number;
      size: number;
      /** What the cell gets, and the two parts each of them is made of. */
      found: Array<{ variable: string; rule: number; split: number }>;
    }
  | { do: "accept" }
  | { do: "stuck"; on: string; state?: number; top?: string };

export interface ParseMoment {
  /** How many symbols of the word are read. */
  read: number;
  /** From the bottom to the top; a parser from the bottom keeps a state after each symbol. */
  stack: string[];
  act: Act;
}

export interface Parse {
  accepted: boolean;
  nodes: TreeNode[];
  /** The trees: one, or for a parser from the bottom everything it hasn't joined yet. */
  roots: number[];
  moments: ParseMoment[];
}

const NEVER = Infinity;
/** A parse that takes more steps than this is not one to step through. */
const MOST_STEPS = 5_000;

class Tree {
  nodes: TreeNode[] = [];
  add(symbol: string, variable: boolean, born: number, children: number[] = []) {
    this.nodes.push({ symbol, variable, children, born, done: NEVER });
    return this.nodes.length - 1;
  }
}

/* ---------- LL(1): from the top ---------- */

export interface LlTable {
  sets: Sets;
  end: string;
  /** For a variable and the next symbol, the rules that could be used. */
  cells: Map<string, Map<string, number[]>>;
  /** Where there is more than one. */
  conflict: { variable: string; on: string; rules: number[] } | null;
}

export function llTable(grammar: Rules): LlTable {
  const sets = setsOf(grammar);
  const cells = new Map(
    [...grammar.variables].map((v) => [v, new Map<string, number[]>()]),
  );
  let conflict: LlTable["conflict"] = null;
  grammar.rules.forEach(({ left: [variable], right }, rule) => {
    const { first, empty } = firstOf(right, sets);
    const row = cells.get(variable)!;
    for (const on of new Set([
      ...first,
      ...(empty ? sets.follow.get(variable)! : []),
    ])) {
      const rules = [...(row.get(on) ?? []), rule];
      row.set(on, rules);
      if (rules.length > 1 && (!conflict || conflict.rules === row.get(on)))
        conflict = { variable, on, rules };
    }
  });
  return { sets, end: endOf(grammar), cells, conflict };
}

/** Parses with a table that has no conflict. */
export function parseLl(
  grammar: Rules,
  { cells, end }: LlTable,
  word: readonly string[],
): Parse {
  const tree = new Tree();
  const root = tree.add(grammar.start, true, 0);
  const stack = [root];
  const moments: ParseMoment[] = [];
  let read = 0;
  for (;;) {
    const step = moments.length;
    if (step > MOST_STEPS) throw new TooLarge();
    const on = word[read] ?? end;
    const say = (act: Act) =>
      moments.push({
        read,
        stack: [end, ...stack.map((id) => tree.nodes[id].symbol)],
        act,
      });
    const top = stack.at(-1);
    if (top === undefined) {
      const accepted = read === word.length;
      say(accepted ? { do: "accept" } : { do: "stuck", on });
      return { accepted, nodes: tree.nodes, roots: [root], moments };
    }
    const node = tree.nodes[top];
    if (!node.variable) {
      if (node.symbol !== on || read === word.length) {
        say({ do: "stuck", on, top: node.symbol });
        return { accepted: false, nodes: tree.nodes, roots: [root], moments };
      }
      say({ do: "match", on });
      node.done = step;
      stack.pop();
      read++;
      continue;
    }
    const rule = cells.get(node.symbol)?.get(on)?.[0];
    if (rule === undefined) {
      say({ do: "stuck", on, top: node.symbol });
      return { accepted: false, nodes: tree.nodes, roots: [root], moments };
    }
    say({ do: "expand", rule, on });
    node.done = step;
    stack.pop();
    node.children = grow(tree, grammar, grammar.rules[rule], step);
    if (grammar.rules[rule].right.length) stack.push(...[...node.children].reverse());
  }
}

/** The nodes of a right side; an empty one gets a node that says so. */
function grow(tree: Tree, { variables }: Rules, { right }: Rule, step: number) {
  if (right.length)
    return right.map((symbol) => tree.add(symbol, variables.has(symbol), step));
  const id = tree.add("", false, step);
  tree.nodes[id].done = step;
  return [id];
}

/* ---------- SLR(1): from the bottom ---------- */

/** A rule and how far it is; rule -1 is the one that adds an end to the start. */
export interface Item {
  rule: number;
  dot: number;
}

export type LrAction =
  { do: "shift"; state: number } | { do: "reduce"; rule: number } | { do: "accept" };

export interface LrTable {
  sets: Sets;
  end: string;
  states: Array<{
    items: Item[];
    actions: Map<string, LrAction[]>;
    /** The state after a variable. */
    goto: Map<string, number>;
  }>;
  conflict: { state: number; on: string; actions: LrAction[] } | null;
}

const MOST_STATES = 300;

export function slrTable(grammar: Rules): LrTable {
  const { rules, variables, start } = grammar;
  const sets = setsOf(grammar);
  const end = endOf(grammar);
  const sideOf = (rule: number) => (rule < 0 ? [start] : rules[rule].right);
  const closure = (kernel: Item[]): Item[] => {
    const items = [...kernel];
    const opened = new Set<string>();
    for (const { rule, dot } of items) {
      const next = sideOf(rule)[dot];
      if (next === undefined || !variables.has(next) || opened.has(next)) continue;
      opened.add(next);
      rules.forEach(({ left }, i) => {
        if (left[0] === next) items.push({ rule: i, dot: 0 });
      });
    }
    return items;
  };
  const keyOf = (items: Item[]) =>
    items
      .map(({ rule, dot }) => `${rule}.${dot}`)
      .sort()
      .join();
  const first = [{ rule: -1, dot: 0 }];
  const known = new Map([[keyOf(first), 0]]);
  const states: LrTable["states"] = [
    { items: closure(first), actions: new Map(), goto: new Map() },
  ];
  let conflict: LrTable["conflict"] = null;
  for (const [at, state] of states.entries()) {
    if (states.length > MOST_STATES) throw new TooLarge();
    const act = (on: string, action: LrAction) => {
      const actions = [...(state.actions.get(on) ?? []), action];
      state.actions.set(on, actions);
      if (
        actions.length > 1 &&
        (!conflict || (conflict.state === at && conflict.on === on))
      )
        conflict = { state: at, on, actions };
    };
    const moves = new Map<string, Item[]>();
    for (const { rule, dot } of state.items) {
      const next = sideOf(rule)[dot];
      if (next !== undefined)
        moves.set(next, [...(moves.get(next) ?? []), { rule, dot: dot + 1 }]);
    }
    for (const [symbol, kernel] of moves) {
      let to = known.get(keyOf(kernel));
      if (to === undefined) {
        to = states.length;
        known.set(keyOf(kernel), to);
        states.push({ items: closure(kernel), actions: new Map(), goto: new Map() });
      }
      if (variables.has(symbol)) state.goto.set(symbol, to);
      else act(symbol, { do: "shift", state: to });
    }
    for (const { rule, dot } of state.items) {
      if (dot < sideOf(rule).length) continue;
      if (rule < 0) act(end, { do: "accept" });
      else
        for (const on of sets.follow.get(rules[rule].left[0])!)
          act(on, { do: "reduce", rule });
    }
  }
  return { sets, end, states, conflict };
}

export function parseSlr(
  grammar: Rules,
  { states, end }: LrTable,
  word: readonly string[],
): Parse {
  const tree = new Tree();
  const stack: Array<{ state: number; node: number }> = [{ state: 0, node: -1 }];
  const moments: ParseMoment[] = [];
  let read = 0;
  for (;;) {
    const step = moments.length;
    if (step > MOST_STEPS) throw new TooLarge();
    const { state } = stack.at(-1)!;
    const on = word[read] ?? end;
    const say = (act: Act) =>
      moments.push({
        read,
        stack: stack.flatMap(({ node, state: own }) => [
          ...(node < 0 ? [] : [tree.nodes[node].symbol]),
          String(own),
        ]),
        act,
      });
    const finish = (accepted: boolean): Parse => ({
      accepted,
      nodes: tree.nodes,
      roots: stack.slice(1).map(({ node }) => node),
      moments,
    });
    // An end mark typed in the word isn't the end.
    const action =
      read < word.length && on === end ? undefined : states[state].actions.get(on)?.[0];
    if (!action) {
      say({ do: "stuck", on, state });
      return finish(false);
    }
    if (action.do === "accept") {
      say({ do: "accept" });
      return finish(true);
    }
    if (action.do === "shift") {
      say({ do: "shift", on, state: action.state });
      const node = tree.add(on, false, step);
      tree.nodes[node].done = step;
      stack.push({ state: action.state, node });
      read++;
      continue;
    }
    const { left, right } = grammar.rules[action.rule];
    const children = right.length
      ? stack.slice(-right.length).map(({ node }) => node)
      : grow(tree, grammar, grammar.rules[action.rule], step);
    const below = stack.at(-1 - right.length)!.state;
    const to = states[below].goto.get(left[0])!;
    say({ do: "reduce", rule: action.rule, on, state: to });
    if (right.length) stack.splice(-right.length);
    const node = tree.add(left[0], true, step, children);
    tree.nodes[node].done = step;
    stack.push({ state: to, node });
  }
}

/* ---------- CYK: every part of the word, the short ones first ---------- */

type Way = { rule: number; split: number };
type Cells = Map<string, Way>[][];

/** For every part of the word, by its size and where it starts: what can become it. */
function fill({ rules }: Rules, word: readonly string[]): Cells {
  const single = rules.flatMap(({ left, right }, rule) =>
    right.length === 1 ? [{ variable: left[0], on: right[0], rule }] : [],
  );
  const pairs = rules.flatMap(({ left, right }, rule) =>
    right.length === 2 ? [{ variable: left[0], a: right[0], b: right[1], rule }] : [],
  );
  const cells: Cells = [[]];
  for (let size = 1; size <= word.length; size++) {
    cells[size] = [];
    for (let from = 0; from + size <= word.length; from++) {
      const cell = new Map<string, Way>();
      if (size === 1) {
        for (const { variable, on, rule } of single)
          if (on === word[from] && !cell.has(variable))
            cell.set(variable, { rule, split: 0 });
      } else
        for (let split = 1; split < size; split++) {
          const first = cells[split][from];
          const second = cells[size - split][from + split];
          if (!first.size || !second.size) continue;
          for (const { variable, a, b, rule } of pairs)
            if (!cell.has(variable) && first.has(a) && second.has(b))
              cell.set(variable, { rule, split });
        }
      cells[size][from] = cell;
    }
  }
  return cells;
}

/** The longest word whose whole table is filled in: the work grows with its third power. */
export const LONGEST_WORD = 120;

/** Whether words are in the language of a grammar without context; null for a word too long. */
export function membership(
  grammar: Rules,
): (word: readonly string[]) => boolean | null {
  const { result } = rewrite(grammar, "normal");
  const empty = result.rules.some(({ right }) => !right.length);
  return (word) => {
    if (!word.length) return empty;
    if (word.length > LONGEST_WORD) return null;
    return fill(result, word)[word.length][0].has(result.start);
  };
}

/** Fills the table for a grammar in Chomsky normal form, one cell each step. */
export function parseCyk(normal: Rules, word: readonly string[]): Parse {
  const tree = new Tree();
  const moments: ParseMoment[] = [];
  if (!word.length) {
    const rule = normal.rules.findIndex(({ right }) => !right.length);
    if (rule < 0) {
      moments.push({ read: 0, stack: [], act: { do: "stuck", on: "" } });
      return { accepted: false, nodes: [], roots: [], moments };
    }
    const root = tree.add(normal.start, true, 0);
    tree.nodes[root].done = 0;
    tree.nodes[root].children = grow(tree, normal, normal.rules[rule], 0);
    moments.push({ read: 0, stack: [], act: { do: "accept" } });
    return { accepted: true, nodes: tree.nodes, roots: [root], moments };
  }
  const cells = fill(normal, word);
  const stepOf = new Map<string, number>();
  for (let size = 1; size <= word.length; size++)
    for (let from = 0; from + size <= word.length; from++) {
      stepOf.set(`${size} ${from}`, moments.length);
      moments.push({
        read: 0,
        stack: [],
        act: {
          do: "cell",
          from,
          size,
          found: [...cells[size][from]].map(([variable, way]) => ({
            variable,
            ...way,
          })),
        },
      });
    }
  const accepted = cells[word.length][0].has(normal.start);
  moments.push({
    read: word.length,
    stack: [],
    act: accepted ? { do: "accept" } : { do: "stuck", on: "" },
  });
  const build = (variable: string, size: number, from: number): number => {
    const { rule, split } = cells[size][from].get(variable)!;
    const step = stepOf.get(`${size} ${from}`)!;
    const { right } = normal.rules[rule];
    const children =
      size === 1
        ? [tree.add(right[0], false, step)]
        : [build(right[0], split, from), build(right[1], size - split, from + split)];
    const id = tree.add(variable, true, step, children);
    for (const node of size === 1 ? [id, children[0]] : [id])
      tree.nodes[node].done = step;
    return id;
  };
  const roots = accepted ? [build(normal.start, word.length, 0)] : [];
  return { accepted, nodes: tree.nodes, roots, moments };
}

/* ---------- Brute force: every derivation, the short ones first ---------- */

/** One line of a derivation, and what the next step does to it. */
export interface Form {
  symbols: string[];
  /** The rule used on it, and where; null for the last line. */
  use: { rule: number; at: number } | null;
}

export interface Found {
  verdict: Verdict;
  derivation: Form[];
  /** Another way to the same word: the grammar is ambiguous. */
  other: Form[] | null;
  /** How many lines were tried. */
  tried: number;
}

const MOST_FORMS = 60_000;

/**
 * Tries the rules on everything until the word is there. For a grammar without context only
 * the first variable is replaced, so two derivations are two trees.
 */
export function search(
  grammar: Rules,
  word: readonly string[],
  most = MOST_FORMS,
): Found {
  const { rules, variables, start } = grammar;
  const free = isContextFree(grammar);
  const shortest = free ? shortestOf(grammar) : new Map<string, number>();
  const grows = rules.every(({ left, right }) => right.length >= left.length);
  const have = countOf(word);

  type Node = {
    symbols: string[];
    before: Node | null;
    use: { rule: number; at: number } | null;
    /** The second way here, when there is one. */
    also: { before: Node; use: { rule: number; at: number } } | null;
  };
  const hopeful = (symbols: string[]): boolean => {
    if (!free) return grows ? symbols.length <= word.length : symbols.length < 200;
    let size = 0;
    let fixed = true;
    const used = new Map<string, number>();
    for (const [i, symbol] of symbols.entries()) {
      if (variables.has(symbol)) {
        fixed = false;
        size += shortest.get(symbol) ?? NEVER;
      } else {
        if (fixed && word[i] !== symbol) return false;
        const count = (used.get(symbol) ?? 0) + 1;
        if (count > (have.get(symbol) ?? 0)) return false;
        used.set(symbol, count);
        size++;
      }
      if (size > word.length) return false;
    }
    // More empty variables than this never help to find a tree.
    return symbols.length <= 2 * word.length + 12;
  };
  const target = word.join("\n");
  const from: Node = { symbols: [start], before: null, use: null, also: null };
  const known = new Map([[start, from]]);
  const queue = [from];
  let found: Node | null = null;
  let stopped = false;
  for (const node of queue) {
    if (queue.length > most) {
      stopped = true;
      break;
    }
    const at = free ? node.symbols.findIndex((symbol) => variables.has(symbol)) : -1;
    if (free && at < 0) continue;
    const places = free ? [at] : node.symbols.map((_, i) => i);
    for (const place of places)
      for (const [rule, { left, right }] of rules.entries()) {
        if (left.some((symbol, i) => node.symbols[place + i] !== symbol)) continue;
        const symbols = node.symbols.toSpliced(place, left.length, ...right);
        const key = symbols.join("\n");
        const use = { rule, at: place };
        const old = known.get(key);
        if (old) {
          if (free) old.also ??= { before: node, use };
          continue;
        }
        if (!hopeful(symbols)) continue;
        const next: Node = { symbols, before: node, use, also: null };
        known.set(key, next);
        queue.push(next);
        if (key === target && symbols.every((symbol) => !variables.has(symbol)))
          found = next;
      }
    // One derivation is enough when a second doesn't say anything.
    if (found && !free) break;
  }

  if (!found)
    return {
      verdict:
        stopped || (!free && !grows && queue.length > 1 && cutShort(queue))
          ? "unknown"
          : "rejected",
      derivation: [],
      other: null,
      tried: queue.length,
    };
  const pathOf = (way: (node: Node) => Pick<Node, "before" | "use">) => {
    const forms: Form[] = [{ symbols: found.symbols, use: null }];
    let { before, use } = way(found);
    while (before) {
      forms.push({ symbols: before.symbols, use });
      ({ before, use } = way(before));
    }
    return forms.reverse();
  };
  const derivation = pathOf((node) => node);
  let other: Form[] | null = null;
  if (free) {
    // The last line with two ways to it, unless the second goes around in a circle.
    const onPath = new Set<Node>();
    for (let node: Node | null = found; node; node = node.before) onPath.add(node);
    for (const turn of onPath) {
      if (!turn.also || leadsTo(turn, turn.also.before)) continue;
      const { also } = turn;
      other = pathOf((node) => (node === turn ? also : node));
      break;
    }
  }
  return { verdict: "accepted", derivation, other, tried: queue.length };

  function leadsTo(turn: Node, node: Node): boolean {
    for (let at: Node | null = node; at; at = at.before) if (at === turn) return true;
    return false;
  }
}

/** Whether a line got so long that its followers were left out. */
const cutShort = (queue: Array<{ symbols: string[] }>) =>
  queue.some(({ symbols }) => symbols.length > 190);

function countOf(word: readonly string[]) {
  const count = new Map<string, number>();
  for (const symbol of word) count.set(symbol, (count.get(symbol) ?? 0) + 1);
  return count;
}

/** The length of the shortest word each variable can become. */
function shortestOf({ rules, variables }: Rules): Map<string, number> {
  const found = new Map<string, number>();
  for (let grew = true; grew;) {
    grew = false;
    for (const { left, right } of rules) {
      const size = right.reduce(
        (sum, symbol) =>
          sum + (variables.has(symbol) ? (found.get(symbol) ?? NEVER) : 1),
        0,
      );
      if (size < (found.get(left[0]) ?? NEVER)) {
        found.set(left[0], size);
        grew = true;
      }
    }
  }
  return found;
}

/** A derivation of a grammar without context, as a parse to step through. */
export function parseOf(grammar: Rules, derivation: readonly Form[]): Parse {
  const tree = new Tree();
  const root = tree.add(grammar.start, true, 0);
  /** The nodes that make up the line. */
  let line = [root];
  const moments = derivation.map(({ symbols, use }, step): ParseMoment => {
    if (!use) return { read: symbols.length, stack: [], act: { do: "accept" } };
    const node = tree.nodes[line[use.at]];
    node.done = step;
    const rule = grammar.rules[use.rule];
    node.children = grow(tree, grammar, rule, step);
    for (const id of node.children)
      if (!tree.nodes[id].variable) tree.nodes[id].done = step;
    line = line.toSpliced(use.at, 1, ...(rule.right.length ? node.children : []));
    return { read: 0, stack: [], act: { do: "expand", rule: use.rule, on: null } };
  });
  return { accepted: true, nodes: tree.nodes, roots: [root], moments };
}

/** Which parsers a grammar can be given to: the first three need one without context. */
export const canParse = (grammar: Rules, parser: Parser): boolean =>
  parser === "search" || isContextFree(grammar);
