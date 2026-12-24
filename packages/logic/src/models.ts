import {
  isPropositional,
  key,
  names as namesIn,
  not,
  predicates as predicatesIn,
  sentences,
  type Formula,
} from "./formula.js";
import { MOST_LETTERS, rowsOf, value } from "./truth.js";

/** A small world to read formulas in: its things are 0, 1, 2 and so on. */
export interface World {
  size: number;
  /** Which thing each name is for. */
  names: Record<string, number>;
  /** What each predicate is true of, by name and places, such as "L/2"; "P/0" is a sentence. */
  holds: Record<string, number[][]>;
}

export const place = (name: string, places: number) => `${name}/${places}`;

/** Whether a formula is true in a world. */
export function isTrue(
  formula: Formula,
  world: World,
  bound: Readonly<Record<string, number>> = {},
): boolean {
  const thing = (term: string) => bound[term] ?? world.names[term] ?? 0;
  const each = (test: (own: number) => boolean, all: boolean) => {
    for (let own = 0; own < world.size; own++) if (test(own) !== all) return !all;
    return all;
  };
  switch (formula.is) {
    case "bottom":
      return false;
    case "atom": {
      const things = formula.terms.map(thing);
      return (world.holds[place(formula.name, things.length)] ?? []).some((own) =>
        own.every((one, i) => one === things[i]),
      );
    }
    case "equal":
      return thing(formula.left) === thing(formula.right);
    case "not":
      return !isTrue(formula.of, world, bound);
    case "and":
      return isTrue(formula.left, world, bound) && isTrue(formula.right, world, bound);
    case "or":
      return isTrue(formula.left, world, bound) || isTrue(formula.right, world, bound);
    case "if":
      return !isTrue(formula.left, world, bound) || isTrue(formula.right, world, bound);
    case "iff":
      return isTrue(formula.left, world, bound) === isTrue(formula.right, world, bound);
    default:
      return each(
        (own) => isTrue(formula.of, world, { ...bound, [formula.variable]: own }),
        formula.is === "all",
      );
  }
}

export interface Search {
  world: World | null;
  /** Worlds up to this size were all tried. */
  upTo: number;
}

/**
 * Looks for a world where all formulas are true, the smallest first. Finding none up to a size
 * says nothing about larger ones, except for formulas without names and variables.
 */
export function findWorld(
  formulas: readonly Formula[],
  most = 4,
  time = 1_200,
): Search {
  const until = Date.now() + time;
  const letters = sentences(formulas);
  if (formulas.every(isPropositional) && letters.length <= MOST_LETTERS) {
    const row = rowsOf(letters).find((own) => formulas.every((f) => value(f, own)));
    if (!row) return { world: null, upTo: Infinity };
    const holds = Object.fromEntries(
      letters.map((name) => [place(name, 0), row[name] ? [[]] : []]),
    );
    return { world: { size: 1, names: {}, holds }, upTo: Infinity };
  }
  const plain = formulas.every(isPropositional);
  const all = namesIn(formulas);
  for (let size = 1; size <= (plain ? 1 : most); size++)
    for (const names of placings(all, size)) {
      const found = solve(formulas, size, names, until);
      if (found === undefined) return { world: null, upTo: size - 1 };
      if (found) return { world: found, upTo: size };
    }
  return { world: null, upTo: plain ? Infinity : most };
}

/** A world where the premises are true and the conclusion is false. */
export const counterexample = (
  premises: readonly Formula[],
  conclusion: Formula,
  most?: number,
  time?: number,
): Search => findWorld([...premises, not(conclusion)], most, time);

/** Every way to give things to names, leaving out the ones that only differ in their order. */
function* placings(
  names: readonly string[],
  size: number,
  used = 0,
): Generator<Record<string, number>> {
  const [first, ...rest] = names;
  if (first === undefined) return yield {};
  for (let own = 0; own < Math.min(size, used + 1); own++)
    for (const others of placings(rest, size, Math.max(used, own + 1)))
      yield { [first]: own, ...others };
}

/** Whether something is true once the clauses are, or already known. */
type Lit = number | boolean;

/**
 * One size and one placing of the names: what the formulas say about each thing becomes clauses
 * about plain sentences, which are then solved. Undefined when time is up.
 */
function solve(
  formulas: readonly Formula[],
  size: number,
  names: Record<string, number>,
  until: number,
): World | null | undefined {
  const atoms = new Map<string, number>();
  const known = new Map<string, Lit>();
  const clauses: number[][] = [];
  let count = 0;

  const both = (is: "and" | "or", all: Lit[]): Lit => {
    const stop = is === "or";
    if (all.includes(stop)) return stop;
    const open = [...new Set(all.filter((own) => typeof own === "number"))];
    if (!open.length) return !stop;
    if (open.length === 1) return open[0];
    const own = ++count;
    const sign = is === "and" ? 1 : -1;
    for (const one of open) clauses.push([-sign * own, sign * one]);
    clauses.push([sign * own, ...open.map((one) => -sign * one)]);
    return own;
  };
  const flip = (own: Lit): Lit => (typeof own === "boolean" ? !own : -own);

  const ground = (formula: Formula, bound: Record<string, number>): Lit => {
    const thing = (term: string) => bound[term] ?? names[term];
    switch (formula.is) {
      case "bottom":
        return false;
      case "equal":
        return thing(formula.left) === thing(formula.right);
      case "atom": {
        const id = [
          place(formula.name, formula.terms.length),
          ...formula.terms.map(thing),
        ].join(" ");
        if (!atoms.has(id)) atoms.set(id, ++count);
        return atoms.get(id)!;
      }
      case "not":
        return flip(ground(formula.of, bound));
      case "and":
      case "or":
        return both(formula.is, [
          ground(formula.left, bound),
          ground(formula.right, bound),
        ]);
      case "if":
        return both("or", [
          flip(ground(formula.left, bound)),
          ground(formula.right, bound),
        ]);
      case "iff": {
        const [left, right] = [
          ground(formula.left, bound),
          ground(formula.right, bound),
        ];
        return both("and", [
          both("or", [flip(left), right]),
          both("or", [left, flip(right)]),
        ]);
      }
      default: {
        const id = `${key(formula)} ${Object.entries(bound)}`;
        const before = known.get(id);
        if (before !== undefined) return before;
        const own = both(
          formula.is === "all" ? "and" : "or",
          Array.from({ length: size }, (_, i) =>
            ground(formula.of, { ...bound, [formula.variable]: i }),
          ),
        );
        known.set(id, own);
        return own;
      }
    }
  };

  for (const formula of formulas) {
    const own = ground(formula, {});
    if (own === false) return null;
    if (own !== true) clauses.push([own]);
    if (Date.now() > until) return undefined;
  }
  const found = satisfy(clauses, count, until);
  if (!found) return found;
  const holds: Record<string, number[][]> = {};
  for (const name of sentences(formulas)) holds[place(name, 0)] = [];
  for (const { name, places } of predicatesIn(formulas))
    holds[place(name, places)] = [];
  for (const [id, atom] of atoms) {
    const [own, ...things] = id.split(" ");
    if (found[atom] === 1) holds[own].push(things.map(Number));
  }
  for (const own of Object.values(holds))
    own.sort((a, b) => (`${a}` < `${b}` ? -1 : 1));
  return { size, names, holds };
}

/** Values for clauses of numbered sentences, 1 for true and -1 for false; null when none do. */
function satisfy(
  clauses: readonly number[][],
  count: number,
  until: number,
): Int8Array | null | undefined {
  const values = new Int8Array(count + 1);
  const holds = (lit: number) => (lit > 0 ? values[lit] : -values[-lit]);
  const at: number[][] = Array.from({ length: 2 * count + 2 }, () => []);
  const slot = (lit: number) => (lit > 0 ? 2 * lit : -2 * lit + 1);
  clauses.forEach((clause, i) => clause.forEach((lit) => at[slot(lit)].push(i)));
  const trail: number[] = [];

  /** Sets one, and everything that follows from it. */
  const set = (lit: number): boolean => {
    if (holds(lit)) return holds(lit) > 0;
    const from = trail.length;
    const put = (own: number) => {
      values[Math.abs(own)] = own > 0 ? 1 : -1;
      trail.push(own);
    };
    put(lit);
    for (let i = from; i < trail.length; i++)
      for (const index of at[slot(-trail[i])]) {
        let open = 0;
        let left = 0;
        let done = false;
        for (const own of clauses[index]) {
          const now = holds(own);
          if (now > 0) {
            done = true;
            break;
          }
          if (now === 0) {
            open = own;
            left++;
          }
        }
        if (done) continue;
        if (!left) return false;
        if (left === 1) put(open);
      }
    return true;
  };
  const back = (to: number) => {
    while (trail.length > to) values[Math.abs(trail.pop()!)] = 0;
  };

  let ticks = 0;
  let late = false;
  const search = (): boolean => {
    if (++ticks % 256 === 0 && Date.now() > until) late = true;
    if (late) return false;
    let next = 1;
    while (next <= count && values[next]) next++;
    if (next > count) return true;
    const from = trail.length;
    for (const lit of [-next, next]) {
      if (set(lit) && search()) return true;
      back(from);
    }
    return false;
  };
  for (const clause of clauses) if (clause.length === 1 && !set(clause[0])) return null;
  if (search()) return values;
  return late ? undefined : null;
}
