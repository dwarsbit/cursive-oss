import { grammarKind, isContextFree, type Rule, type Rules } from "./grammar.js";
import { arrange } from "./layout.js";
import {
  newId,
  STACK_START,
  symbols,
  TooLarge,
  type FaDoc,
  type FaTransition,
  type PdaDoc,
  type PdaTransition,
  type State,
} from "./model.js";
import { freshVariable } from "./rewrite.js";

/** An automaton made from a grammar rule by rule. */
export interface FromRules<D> {
  doc: D;
  /** For each rule, the places of its transitions; the ones that no rule makes come first. */
  own: number[][];
  fixed: number[];
  /** The one character that stands for a longer variable in the automaton. */
  short: Map<string, string>;
}

/** Whether a grammar's terminals are single characters, all an automaton can read. */
export const readsCharacters = ({ rules, variables }: Rules): boolean =>
  rules.every(({ right }) =>
    right.every((symbol) => variables.has(symbol) || [...symbol].length === 1),
  );

/** One character for every variable, where the stack's own sign and the terminals stay free. */
function shortNames({ rules, variables }: Rules): Map<string, string> {
  const terminals = rules.flatMap(({ right }) =>
    right.filter((s) => !variables.has(s)),
  );
  const fits = (s: string) =>
    [...s].length === 1 && s !== STACK_START && !terminals.includes(s);
  const used = new Set([STACK_START, ...terminals, ...[...variables].filter(fits)]);
  const letters = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));
  const greek = Array.from({ length: 24 }, (_, i) => String.fromCharCode(0x391 + i));
  return new Map(
    [...variables].map((variable) => {
      if (fits(variable)) return [variable, variable];
      const free = [...letters, ...greek].find((c) => !used.has(c));
      if (!free) throw new TooLarge();
      used.add(free);
      return [variable, free];
    }),
  );
}

/**
 * A pushdown automaton for a grammar without context. Down (LL): the start variable goes on the
 * stack, a variable on top becomes the right side of a rule, and a terminal on top is read. Up
 * (LR): what is read goes on the stack, and the right side of a rule on top becomes its
 * variable.
 */
export function grammarToPda(grammar: Rules, way: "down" | "up"): FromRules<PdaDoc> {
  const { rules, variables, start } = grammar;
  if (!isContextFree(grammar) || !readsCharacters(grammar)) throw new TooLarge();
  const short = shortNames(grammar);
  const say = (side: readonly string[]) => side.map((s) => short.get(s) ?? s).join("");
  const terminals = [
    ...new Set(rules.flatMap(({ right }) => right.filter((s) => !variables.has(s)))),
  ];
  const Z = STACK_START;
  const [loop, transitions]: [string, PdaTransition[]] =
    way === "down"
      ? [
          "s1",
          [
            { from: "s0", to: "s1", read: "", pop: "", push: say([start]) },
            ...terminals.map((a) => ({
              from: "s1",
              to: "s1",
              read: a,
              pop: a,
              push: "",
            })),
            { from: "s1", to: "s2", read: "", pop: Z, push: Z },
          ],
        ]
      : [
          "s0",
          [
            ...terminals.map((a) => ({
              from: "s0",
              to: "s0",
              read: a,
              pop: "",
              push: a,
            })),
            { from: "s0", to: "s1", read: "", pop: say([start]), push: "" },
            { from: "s1", to: "s2", read: "", pop: Z, push: Z },
          ],
        ];
  const fixed = transitions.length;
  for (const { left, right } of rules)
    transitions.push(
      way === "down"
        ? { from: loop, to: loop, read: "", pop: say(left), push: say(right) }
        : {
            from: loop,
            to: loop,
            read: "",
            // The top of the stack is the end of the right side.
            pop: say([...right].reverse()),
            push: say(left),
          },
    );
  return {
    short,
    fixed: transitions.slice(0, fixed).map((_, i) => i),
    own: rules.map((_, i) => [fixed + i]),
    doc: {
      kind: "pda",
      id: newId(),
      name: "",
      acceptBy: "state",
      start: "s0",
      states: [0, 1, 2].map((i) => ({
        id: `s${i}`,
        name: `q${i}`,
        x: 120 + i * 230,
        y: 240,
        ...(i === 2 ? { accept: true } : {}),
      })),
      transitions,
      words: [],
    },
  };
}

/** A finite automaton for a grammar whose variables are only at the end, or only at the start. */
export function grammarToFa(grammar: Rules): FromRules<FaDoc> {
  const kind = grammarKind(grammar);
  const linear = kind === "right-linear" || kind === "left-linear";
  if (!linear || !readsCharacters(grammar)) throw new TooLarge();
  const { rules, variables, start } = grammar;
  const right = kind === "right-linear";
  const names = [...variables];
  const extra = variables.has("F") ? freshVariable(grammar, "F") : "F";
  const states: State[] = names.map((name) => ({ id: name, name, x: 0, y: 0 }));
  // To the right it ends in a state of its own; to the left it begins there.
  const alone = states.length;
  states.push({ id: "end", name: extra, x: 0, y: 0 });
  states[right ? alone : names.indexOf(start)].accept = true;
  const transitions: FaTransition[] = [];
  const own = rules.map((rule) => {
    const { left } = rule;
    const variable = rule.right.find((s) => variables.has(s));
    const word = rule.right.filter((s) => !variables.has(s));
    const [from, to] = right
      ? [left[0], variable ?? "end"]
      : [variable ?? "end", left[0]];
    const places: number[] = [];
    let at = from;
    (word.length ? word : [""]).forEach((read, i) => {
      let next = to;
      if (i < word.length - 1) {
        next = `m${states.length}`;
        states.push({
          id: next,
          name: `${left[0]}${states.length - alone}`,
          x: 0,
          y: 0,
        });
      }
      places.push(transitions.push({ from: at, to: next, read }) - 1);
      at = next;
    });
    return places;
  });
  const doc: FaDoc = {
    kind: "fa",
    id: newId(),
    name: "",
    start: right ? start : "end",
    states,
    transitions,
    words: [],
  };
  return { doc: arrange(doc), own, fixed: [], short: new Map() };
}

/** Rules made from an automaton, and what each comes from. */
export interface ToRules {
  grammar: Rules;
  steps: Array<{
    /** The state or the transitions these rules are for. */
    states: string[];
    transitions: number[];
    rules: Rule[];
  }>;
  /** What each variable stands for, by its name. */
  means: Map<string, { from: string; top?: string; to?: string }>;
}

/** Letters for variables that the terminals don't have, S for the first. */
function letters(terminals: ReadonlySet<string>) {
  const free = ["S", ..."ABCDEFGHIJKLMNOPQRTUVWXYZ"].filter((c) => !terminals.has(c));
  return (index: number) =>
    free[index % free.length] + "'".repeat(Math.floor(index / free.length));
}

/** A rule for every transition, and an empty one where the automaton accepts. */
export function faToGrammar(doc: FaDoc): ToRules {
  const letter = letters(new Set(doc.transitions.map(({ read }) => read)));
  const states = [...doc.states].sort(
    (a, b) => Number(b.id === doc.start) - Number(a.id === doc.start),
  );
  const variable = new Map(states.map(({ id }, i) => [id, letter(i)]));
  const steps = states.map((state) => {
    const left = [variable.get(state.id)!];
    const own = doc.transitions.flatMap((t, i) => (t.from === state.id ? [i] : []));
    return {
      states: [state.id],
      transitions: own,
      rules: [
        ...own.map((i): Rule => {
          const { read, to } = doc.transitions[i];
          return { left, right: [...(read ? [read] : []), variable.get(to)!] };
        }),
        ...(state.accept ? [{ left, right: [] }] : []),
      ],
    };
  });
  return {
    steps,
    grammar: {
      start: variable.get(doc.start ?? "") ?? "S",
      rules: steps.flatMap(({ rules }) => rules),
      variables: new Set(variable.values()),
    },
    means: new Map([...variable].map(([id, name]) => [name, { from: id }])),
  };
}

const BOTTOM = "⊥";
const MOST_RULES = 400;

/**
 * The rules of a pushdown automaton. A variable stands for going from one state to another
 * while one symbol, and everything put in its place, goes off the stack. Only the ones that can
 * happen are made.
 */
export function pdaToGrammar(doc: PdaDoc): ToRules {
  const stack = new Set([STACK_START, BOTTOM]);
  for (const { pop, push } of doc.transitions)
    for (const c of symbols(pop + push)) stack.add(c);

  /** Transitions that take exactly one symbol off; `by` is where each comes from. */
  type Simple = {
    from: string;
    read: string;
    pop: string;
    push: string[];
    to: string;
    by: number;
  };
  const simple: Simple[] = [];
  let between = 0;
  doc.transitions.forEach(({ from, to, read, pop, push }, by) => {
    const off = symbols(pop);
    const on = symbols(push);
    if (!off.length)
      // Nothing comes off: take whatever is on top, and put it back under the rest.
      for (const top of stack)
        simple.push({ from, read, pop: top, push: [...on, top], to, by });
    else {
      let at = from;
      off.forEach((top, i) => {
        const last = i === off.length - 1;
        const next = last ? to : `between ${between++}`;
        simple.push({
          from: at,
          read: i === 0 ? read : "",
          pop: top,
          push: last ? on : [],
          to: next,
          by,
        });
        at = next;
      });
    }
  });
  // Accepting becomes: in a last state with nothing left, not even the mark at the bottom.
  const LAST = "last";
  if (doc.acceptBy === "stack")
    for (const { id } of doc.states)
      simple.push({ from: id, read: "", pop: BOTTOM, push: [], to: LAST, by: -1 });
  else {
    for (const { id } of doc.states.filter(({ accept }) => accept))
      for (const top of stack)
        simple.push({ from: id, read: "", pop: top, push: [], to: LAST, by: -1 });
    for (const top of stack)
      simple.push({ from: LAST, read: "", pop: top, push: [], to: LAST, by: -1 });
  }

  // What can happen: from a state, with a symbol on top, to the states where it is gone.
  const ends = new Map<string, Set<string>>();
  const key = (from: string, top: string) => `${from}\n${top}`;
  const walk = (from: string, push: readonly string[]): string[][] => {
    let ways: string[][] = [[from]];
    for (const top of push) {
      ways = ways.flatMap((way) =>
        [...(ends.get(key(way.at(-1)!, top)) ?? [])].map((next) => [...way, next]),
      );
      if (ways.length > 5_000) throw new TooLarge();
    }
    return ways;
  };
  for (let grew = true; grew;) {
    grew = false;
    for (const { from, pop, push, to } of simple)
      for (const way of walk(to, push)) {
        const own = ends.get(key(from, pop)) ?? new Set();
        ends.set(key(from, pop), own);
        if (!own.has(way.at(-1)!)) {
          own.add(way.at(-1)!);
          grew = true;
        }
      }
  }

  const letter = letters(new Set(doc.transitions.map(({ read }) => read)));
  const names = new Map<string, string>();
  const means: ToRules["means"] = new Map();
  const queue: Array<{ from: string; top: string; to: string; name: string }> = [];
  const nameOf = (from: string, top: string, to: string) => {
    const id = `${from}\n${top}\n${to}`;
    let name = names.get(id);
    if (!name) {
      // S is for the start.
      name = letter(names.size + 1);
      names.set(id, name);
      means.set(name, { from, top, to });
      queue.push({ from, top, to, name });
    }
    return name;
  };
  const rules: Array<Rule & { by: number }> = [];
  const start = letter(0);
  if (doc.start !== null)
    for (const way of walk(doc.start, [STACK_START, BOTTOM]))
      if (way.at(-1) === LAST)
        rules.push({
          left: [start],
          right: [nameOf(way[0], STACK_START, way[1]), nameOf(way[1], BOTTOM, way[2])],
          by: -1,
        });
  for (const { from, top, to, name } of queue)
    for (const own of simple) {
      if (own.from !== from || own.pop !== top) continue;
      for (const way of walk(own.to, own.push)) {
        if (way.at(-1) !== to) continue;
        rules.push({
          left: [name],
          right: [
            ...(own.read ? [own.read] : []),
            ...own.push.map((symbol, i) => nameOf(way[i], symbol, way[i + 1])),
          ],
          by: own.by,
        });
        if (rules.length > MOST_RULES) throw new TooLarge();
      }
    }
  if (!rules.length) rules.push({ left: [start], right: [start], by: -1 });
  const plain = ({ left, right }: Rule): Rule => ({ left, right });
  const group = (by: number) => rules.filter((rule) => rule.by === by).map(plain);
  return {
    grammar: {
      start,
      rules: rules.map(plain),
      variables: new Set([start, ...names.values()]),
    },
    means,
    steps: [
      { states: [], transitions: [], rules: group(-1) },
      ...doc.transitions.map((_, i) => ({
        states: [],
        transitions: [i],
        rules: group(i),
      })),
    ].filter((step) => step.rules.length),
  };
}
