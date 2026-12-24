import { arrange } from "./layout.js";
import {
  alphabet,
  EPSILON,
  newId,
  symbols,
  TooLarge,
  type FaDoc,
  type FaTransition,
  type State,
} from "./model.js";

/** A regular expression. */
export type Expression =
  | { is: "nothing" }
  | { is: "empty" }
  | { is: "symbol"; symbol: string }
  | { is: "either"; of: Expression[] }
  | { is: "then"; of: Expression[] }
  | { is: "many"; of: Expression };

const NOTHING: Expression = { is: "nothing" };
const EMPTY: Expression = { is: "empty" };

/** What is wrong with an expression, and where: `at` counts characters from 0. */
export class ExpressionError extends Error {
  override name = "ExpressionError";
  constructor(
    readonly why: "open" | "close" | "repeat" | "end",
    readonly at: number,
  ) {
    super(`${why} at ${at}`);
  }
}

const SPECIAL = "|∪+*()\\⁺";
const isEmptyWord = (c: string) => c === EPSILON || c === "λ";

/**
 * Reads an expression as textbooks write them: `a|b`, `a∪b` or `a+b` for either, `ab` for one
 * after the other, `a*` for any number and `a⁺`, or `a+` at the end of a group, for one or more.
 * ε and λ are the empty word, ∅ is no word at all, `\+` is the character +. Spaces don't count.
 */
export function readExpression(text: string): Expression {
  const chars = symbols(text);
  let at = 0;
  const skip = () => {
    while (chars[at] !== undefined && /\s/.test(chars[at])) at++;
  };
  const peek = () => (skip(), chars[at]);
  const ends = (c: string | undefined) => c === undefined || c === ")";
  const isOr = (c: string | undefined) => c === "|" || c === "∪";
  /** A + with something after it to choose from: "a+b", where "a+" repeats a. */
  const plusIsOr = () => {
    let next = at + 1;
    while (chars[next] !== undefined && /\s/.test(chars[next])) next++;
    const c = chars[next];
    return !(ends(c) || isOr(c) || c === "*" || c === "+" || c === "⁺");
  };

  const either = (): Expression => {
    const of = [sequence()];
    while (isOr(peek()) || (peek() === "+" && plusIsOr())) {
      at++;
      of.push(sequence());
    }
    return of.length === 1 ? of[0] : { is: "either", of };
  };
  const sequence = (): Expression => {
    const of: Expression[] = [];
    while (!ends(peek()) && !isOr(peek()) && !(peek() === "+" && plusIsOr()))
      of.push(repeated());
    if (!of.length) throw new ExpressionError("end", at);
    return of.length === 1 ? of[0] : { is: "then", of };
  };
  const repeated = (): Expression => {
    let one = single();
    for (;;) {
      const c = peek();
      if (c === "*") one = { is: "many", of: one };
      else if (c === "⁺" || (c === "+" && !plusIsOr()))
        one = { is: "then", of: [one, { is: "many", of: one }] };
      else return one;
      at++;
    }
  };
  const single = (): Expression => {
    const start = at;
    const c = chars[at++];
    if (c === "(") {
      const inside = either();
      if (peek() !== ")") throw new ExpressionError("open", start);
      at++;
      return inside;
    }
    if (c === "*" || c === "+" || c === "⁺") throw new ExpressionError("repeat", start);
    if (c === "∅") return NOTHING;
    if (isEmptyWord(c)) return EMPTY;
    if (c === "\\") {
      if (chars[at] === undefined) throw new ExpressionError("end", at);
      return { is: "symbol", symbol: chars[at++] };
    }
    return { is: "symbol", symbol: c };
  };

  const whole = either();
  if (peek() !== undefined) throw new ExpressionError("close", at);
  return whole;
}

const rank = { either: 0, then: 1, many: 2, nothing: 3, empty: 3, symbol: 3 } as const;

export function writeExpression(expression: Expression): string {
  const inside = (e: Expression, least: number) =>
    rank[e.is] < least ? `(${writeExpression(e)})` : writeExpression(e);
  switch (expression.is) {
    case "nothing":
      return "∅";
    case "empty":
      return EPSILON;
    case "symbol":
      return SPECIAL.includes(expression.symbol) ||
        isEmptyWord(expression.symbol) ||
        expression.symbol === "∅" ||
        expression.symbol === " "
        ? `\\${expression.symbol}`
        : expression.symbol;
    case "either":
      return expression.of.map((e) => inside(e, 1)).join("|");
    case "then":
      return expression.of.map((e) => inside(e, 1)).join("");
    case "many":
      return `${inside(expression.of, 3)}*`;
  }
}

const text = writeExpression;
const same = (a: Expression, b: Expression) => text(a) === text(b);

/** Whether the empty word is one of its words. */
export function acceptsEmpty(e: Expression): boolean {
  if (e.is === "either") return e.of.some(acceptsEmpty);
  if (e.is === "then") return e.of.every(acceptsEmpty);
  return e.is === "empty" || e.is === "many";
}

/** Either of them, without what the others already say. */
export function either(...parts: Expression[]): Expression {
  const flat = parts.flatMap((e) => (e.is === "either" ? e.of : [e]));
  let of: Expression[] = [];
  for (const e of flat)
    if (e.is !== "nothing" && !of.some((other) => same(e, other))) of.push(e);
  // R|RS* is RS*, and S*R|R is S*R.
  of = of.filter(
    (e) =>
      !of.some((other) => {
        if (other === e || other.is !== "then") return false;
        const [head, tail] = [other.of[0], other.of.at(-1)!];
        return (
          (tail.is === "many" && same(inOrder(...other.of.slice(0, -1)), e)) ||
          (head.is === "many" && same(inOrder(...other.of.slice(1)), e))
        );
      }),
  );
  if (of.some((e) => e.is === "empty")) {
    // ε|RR* is R*, and ε next to what already accepts it says nothing.
    of = of.map((e) => (e.is === "then" ? (isOneOrMore(e) ?? e) : e));
    if (of.some((e) => e.is !== "empty" && acceptsEmpty(e)))
      of = of.filter((e) => e.is !== "empty");
  }
  if (!of.length) return NOTHING;
  return of.length === 1 ? of[0] : { is: "either", of };
}

/** RR* or R*R as R*; undefined for anything else. */
function isOneOrMore(e: { of: Expression[] }): Expression | undefined {
  const [head, tail] = [e.of[0], e.of.at(-1)!];
  if (tail.is === "many" && same(inOrder(...e.of.slice(0, -1)), tail.of)) return tail;
  if (head.is === "many" && same(inOrder(...e.of.slice(1)), head.of)) return head;
  return undefined;
}

// Not named "then": a module that exports that is taken for a promise when it is imported.
export function inOrder(...parts: Expression[]): Expression {
  const of: Expression[] = [];
  for (const e of parts.flatMap((part) => (part.is === "then" ? part.of : [part]))) {
    if (e.is === "nothing") return NOTHING;
    if (e.is === "empty") continue;
    // R*R* is R*.
    if (e.is === "many" && of.length && same(of.at(-1)!, e)) continue;
    of.push(e);
  }
  if (!of.length) return EMPTY;
  return of.length === 1 ? of[0] : { is: "then", of };
}

export function many(e: Expression): Expression {
  if (e.is === "nothing" || e.is === "empty") return EMPTY;
  if (e.is === "many") return e;
  if (e.is === "either") {
    const rest = e.of.filter((part) => part.is !== "empty");
    // (R*|S)* is (R|S)*.
    const bare = rest.map((part) => (part.is === "many" ? part.of : part));
    const inside = either(...bare);
    return inside.is === "many" ? inside : { is: "many", of: inside };
  }
  return { is: "many", of: e };
}

/** An automaton with an expression on each arrow, as the conversions go through. */
export interface Expressive {
  states: State[];
  start: string;
  accept: string;
  arrows: Array<{ from: string; to: string; on: Expression }>;
}

export type ExpressionStep =
  | { why: "prepare"; view: Expressive }
  | {
      why: "remove";
      state: string;
      /** The arrows that take over what went through the state. */
      changed: Array<{
        from: string;
        to: string;
        /** What the arrow said before, or null when there was none. */
        old: Expression | null;
        through: [Expression, Expression | null, Expression];
        on: Expression;
      }>;
      view: Expressive;
    };

/** An expression can double with every state that goes: nobody reads one longer than this. */
const LONGEST = 2_000;

const START = "start";
const ACCEPT = "accept";

/** The expression for the words an automaton accepts, by taking its states away one at a time. */
export function toExpression(doc: FaDoc): {
  expression: Expression;
  steps: ExpressionStep[];
} {
  const xs = doc.states.map((state) => state.x);
  const ys = doc.states.map((state) => state.y);
  const start = doc.states.find((state) => state.id === doc.start);
  const accepting = doc.states.filter((state) => state.accept);
  const mean = (all: number[]) =>
    all.length ? all.reduce((sum, value) => sum + value, 0) / all.length : 240;
  const states: State[] = [
    { id: START, name: "S", x: Math.min(...xs, 270) - 150, y: start?.y ?? mean(ys) },
    ...doc.states.map((state) => ({ ...state, accept: false })),
    {
      id: ACCEPT,
      name: "F",
      x: Math.max(...xs, 0) + 150,
      y: mean(accepting.map((state) => state.y)),
      accept: true,
    },
  ];
  // One arrow between two states, with everything it reads.
  const on = new Map<string, Expression>();
  const key = (from: string, to: string) => `${from}>${to}`;
  const add = (from: string, to: string, e: Expression) =>
    on.set(key(from, to), either(on.get(key(from, to)) ?? NOTHING, e));
  if (doc.start !== null) add(START, doc.start, EMPTY);
  for (const { id } of accepting) add(id, ACCEPT, EMPTY);
  for (const { from, to, read } of doc.transitions)
    add(from, to, read === "" ? EMPTY : { is: "symbol", symbol: read });

  let left = states;
  const view = (): Expressive => ({
    states: left,
    start: START,
    accept: ACCEPT,
    arrows: [...on].map(([k, e]) => {
      const [from, to] = k.split(">");
      return { from, to, on: e };
    }),
  });
  const steps: ExpressionStep[] = [{ why: "prepare", view: view() }];

  const around = (id: string) => {
    const from = left.filter((s) => s.id !== id && on.has(key(s.id, id)));
    const to = left.filter((s) => s.id !== id && on.has(key(id, s.id)));
    return { from, to };
  };
  const cost = (id: string) => {
    const { from, to } = around(id);
    return from.length * to.length;
  };
  for (;;) {
    // The state with the fewest ways through it first: that keeps the expressions short.
    const inside = left.filter((state) => state.id !== START && state.id !== ACCEPT);
    if (!inside.length) break;
    const { id } = inside.reduce((best, state) =>
      cost(state.id) < cost(best.id) ? state : best,
    );
    const { from, to } = around(id);
    const loop = on.get(key(id, id)) ?? null;
    const changed = from.flatMap((a) =>
      to.map((b) => {
        const old = on.get(key(a.id, b.id)) ?? null;
        const into = on.get(key(a.id, id))!;
        const out = on.get(key(id, b.id))!;
        const detour = inOrder(into, loop ? many(loop) : EMPTY, out);
        return {
          from: a.id,
          to: b.id,
          old,
          through: [into, loop, out] as [Expression, Expression | null, Expression],
          on: either(old ?? NOTHING, detour),
        };
      }),
    );
    if (changed.some((arrow) => text(arrow.on).length > LONGEST)) throw new TooLarge();
    left = left.filter((state) => state.id !== id);
    for (const k of [...on.keys()]) if (k.split(">").includes(id)) on.delete(k);
    for (const arrow of changed) on.set(key(arrow.from, arrow.to), arrow.on);
    steps.push({ why: "remove", state: id, changed, view: view() });
  }
  return { expression: on.get(key(START, ACCEPT)) ?? NOTHING, steps };
}

export type NfaStep =
  | { why: "begin"; view: Expressive }
  | {
      why: "either" | "then" | "many" | "nothing";
      from: string;
      to: string;
      on: Expression;
      view: Expressive;
    };

/** An NFA for the words of an expression, by taking its arrows apart one at a time. */
export function toNfa(expression: Expression): { nfa: FaDoc; steps: NfaStep[] } {
  let states = [START, ACCEPT];
  let arrows: Expressive["arrows"] = [{ from: START, to: ACCEPT, on: expression }];
  const raw: Array<{
    step: { why: NfaStep["why"]; from?: string; to?: string; on?: Expression };
    states: string[];
    arrows: Expressive["arrows"];
  }> = [{ step: { why: "begin" }, states, arrows }];
  let made = 0;
  const fresh = () => `s${++made}`;
  for (;;) {
    const at = arrows.findIndex(({ on }) => on.is !== "symbol" && on.is !== "empty");
    if (at < 0) break;
    const { from, to, on } = arrows[at];
    let parts: Expressive["arrows"];
    const added: string[] = [];
    if (on.is === "either") parts = on.of.map((e) => ({ from, to, on: e }));
    else if (on.is === "then") {
      let last = from;
      parts = on.of.map((e, i) => {
        const next = i === on.of.length - 1 ? to : fresh();
        if (next !== to) added.push(next);
        const arrow = { from: last, to: next, on: e };
        last = next;
        return arrow;
      });
    } else if (on.is === "many") {
      const middle = fresh();
      added.push(middle);
      parts = [
        { from, to: middle, on: EMPTY },
        { from: middle, to: middle, on: on.of },
        { from: middle, to, on: EMPTY },
      ];
    } else parts = [];
    arrows = [...arrows.slice(0, at), ...parts, ...arrows.slice(at + 1)];
    // New states go where the reading order wants them: before the accepting one.
    states = [...states.slice(0, -1), ...added, ACCEPT];
    raw.push({ step: { why: on.is as "then", from, to, on }, states, arrows });
  }

  const order = [
    START,
    ...states.filter((id) => id !== START && id !== ACCEPT),
    ACCEPT,
  ];
  const drawn = arrange<FaDoc>({
    kind: "fa",
    id: newId(),
    name: writeExpression(expression),
    states: order.map((id) => ({
      id,
      name: "",
      x: 0,
      y: 0,
      accept: id === ACCEPT,
    })),
    start: START,
    transitions: withoutDoubles(
      arrows.map(({ from, to, on }) => ({
        from,
        to,
        read: on.is === "symbol" ? on.symbol : "",
      })),
    ),
    words: [],
  });
  // Named as they are read, from left to right.
  const inReading = [...drawn.states].sort((a, b) => a.x - b.x || a.y - b.y);
  const names = new Map(inReading.map(({ id }, i) => [id, `q${i}`]));
  const nfa: FaDoc = {
    ...drawn,
    states: inReading.map((state) => ({ ...state, name: names.get(state.id)! })),
  };
  // Every step in the places the finished automaton has, so nothing jumps.
  const placed = new Map(nfa.states.map((state) => [state.id, state]));
  const steps = raw.map(
    ({ step, ...at }) =>
      ({
        ...step,
        view: {
          states: at.states.map((id) => placed.get(id)!),
          start: START,
          accept: ACCEPT,
          arrows: at.arrows,
        },
      }) as NfaStep,
  );
  return { nfa, steps };
}

const withoutDoubles = (transitions: FaTransition[]) => [
  ...new Map(transitions.map((t) => [`${t.from}>${t.to}>${t.read}`, t])).values(),
];

/** An expression for an automaton small enough to read one for, or null. */
export function shortExpression(doc: FaDoc, longest = 60): string | null {
  if (doc.start === null || doc.states.length > 8 || alphabet(doc).length > 8)
    return null;
  const found = writeExpression(toExpression(doc).expression);
  return found.length <= longest ? found : null;
}
