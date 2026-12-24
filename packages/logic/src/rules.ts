import {
  formulaOf,
  instance,
  instanceName,
  key,
  same,
  type Binary,
  type Formula,
  type Quantified,
} from "./formula.js";
import { RULES, type RuleBook, type RuleId } from "./model.js";

/** What a rule takes: a line, or a subproof from its assumption to its last line. */
export type Source = Formula | readonly [assumption: Formula, last: Formula];
export const isSubproof = (
  source: Source,
): source is readonly [assumption: Formula, last: Formula] => Array.isArray(source);

type Pattern = string | readonly [string, string];

interface Shape {
  from: readonly Pattern[];
  gives: string;
}

export interface Rule {
  id: RuleId;
  name: string;
  /** Rules that others can do in more steps. */
  derived?: boolean;
  firstOrder?: boolean;
  /** In patterns, A, B and C are any formula and x any variable. */
  shapes: readonly Shape[];
}

const shape = (from: Pattern[], ...gives: string[]): Shape[] =>
  gives.map((own) => ({ from, gives: own }));

export const RULE: Readonly<Record<RuleId, Rule>> = {
  andI: { id: "andI", name: "∧I", shapes: shape(["A", "B"], "A ∧ B") },
  andE: { id: "andE", name: "∧E", shapes: shape(["A ∧ B"], "A", "B") },
  orI: { id: "orI", name: "∨I", shapes: shape(["A"], "A ∨ B", "B ∨ A") },
  orE: { id: "orE", name: "∨E", shapes: shape(["A ∨ B", ["A", "C"], ["B", "C"]], "C") },
  ifI: { id: "ifI", name: "→I", shapes: shape([["A", "B"]], "A → B") },
  ifE: { id: "ifE", name: "→E", shapes: shape(["A → B", "A"], "B") },
  iffI: {
    id: "iffI",
    name: "↔I",
    shapes: shape(
      [
        ["A", "B"],
        ["B", "A"],
      ],
      "A ↔ B",
    ),
  },
  iffE: {
    id: "iffE",
    name: "↔E",
    shapes: [...shape(["A ↔ B", "A"], "B"), ...shape(["A ↔ B", "B"], "A")],
  },
  notI: { id: "notI", name: "¬I", shapes: shape([["A", "⊥"]], "¬A") },
  notE: { id: "notE", name: "¬E", shapes: shape(["¬A", "A"], "⊥") },
  X: { id: "X", name: "X", shapes: shape(["⊥"], "A") },
  IP: { id: "IP", name: "IP", shapes: shape([["¬A", "⊥"]], "A") },
  R: { id: "R", name: "R", shapes: shape(["A"], "A") },
  DS: {
    id: "DS",
    name: "DS",
    derived: true,
    shapes: [...shape(["A ∨ B", "¬A"], "B"), ...shape(["A ∨ B", "¬B"], "A")],
  },
  MT: { id: "MT", name: "MT", derived: true, shapes: shape(["A → B", "¬B"], "¬A") },
  DNE: { id: "DNE", name: "DNE", derived: true, shapes: shape(["¬¬A"], "A") },
  LEM: {
    id: "LEM",
    name: "LEM",
    derived: true,
    shapes: shape(
      [
        ["A", "B"],
        ["¬A", "B"],
      ],
      "B",
    ),
  },
  DeM: {
    id: "DeM",
    name: "DeM",
    derived: true,
    shapes: [
      ...shape(["¬(A ∨ B)"], "¬A ∧ ¬B"),
      ...shape(["¬A ∧ ¬B"], "¬(A ∨ B)"),
      ...shape(["¬(A ∧ B)"], "¬A ∨ ¬B"),
      ...shape(["¬A ∨ ¬B"], "¬(A ∧ B)"),
    ],
  },
  // What these do with names doesn't fit a pattern: see `apply` and `check`.
  allI: { id: "allI", name: "∀I", firstOrder: true, shapes: [] },
  allE: { id: "allE", name: "∀E", firstOrder: true, shapes: [] },
  someI: { id: "someI", name: "∃I", firstOrder: true, shapes: [] },
  someE: { id: "someE", name: "∃E", firstOrder: true, shapes: [] },
  equalI: { id: "equalI", name: "=I", firstOrder: true, shapes: [] },
  equalE: { id: "equalE", name: "=E", firstOrder: true, shapes: [] },
  CQ: {
    id: "CQ",
    name: "CQ",
    derived: true,
    firstOrder: true,
    shapes: [
      ...shape(["¬∃xA"], "∀x¬A"),
      ...shape(["∀x¬A"], "¬∃xA"),
      ...shape(["¬∀xA"], "∃x¬A"),
      ...shape(["∃x¬A"], "¬∀xA"),
    ],
  },
};

/** How many lines and subproofs each rule cites. */
export const CITES: Readonly<Record<RuleId, { lines: number; subproofs: number }>> =
  Object.fromEntries(
    RULES.map((id) => {
      const own: Partial<Record<RuleId, [number, number]>> = {
        allI: [1, 0],
        allE: [1, 0],
        someI: [1, 0],
        someE: [1, 1],
        equalI: [0, 0],
        equalE: [2, 0],
      };
      const from = RULE[id].shapes[0]?.from ?? [];
      const subproofs = from.filter((pattern) => typeof pattern !== "string").length;
      const [lines, subs] = own[id] ?? [from.length - subproofs, subproofs];
      return [id, { lines, subproofs: subs }];
    }),
  ) as Record<RuleId, { lines: number; subproofs: number }>;

export const ruleName = (id: RuleId, book: RuleBook): string =>
  book.names[id] || RULE[id].name;

const plain = (text: string) =>
  text
    .replace(/\s+/g, "")
    .replace(/<-+>|<>|≡/g, "↔")
    .replace(/-+>|>|⊃/g, "→")
    .replace(/_\|_|#/g, "⊥")
    .replace(/[~-]/g, "¬")
    .replace(/[&^]/g, "∧")
    .replace(/\|/g, "∨")
    .toLowerCase()
    .replace(/^v(?=[ie])/, "∨");

/** Names other books and checkers have for the same rules. */
const ALSO: Partial<Record<RuleId, string[]>> = {
  X: ["⊥E", "EFQ", "exp"],
  IP: ["RAA", "PBC"],
  R: ["Reit"],
  notE: ["⊥I"],
  DNE: ["¬¬E"],
  allI: ["AI", "UG"],
  allE: ["AE", "UI"],
  someI: ["EI", "EG"],
  someE: ["EE"],
  CQ: ["QN"],
};

/** The rule someone means: its id, its name, or another name for it. */
export function ruleIn(text: string, book: RuleBook): RuleId | null {
  const byId = RULES.find((id) => id === text);
  if (byId) return byId;
  const own = plain(text);
  if (!own) return null;
  const has = (list: (id: RuleId) => string[]) =>
    RULES.find((id) => list(id).some((name) => plain(name) === own)) ?? null;
  const other = has((id) => [ruleName(id, book)]);
  return other ?? has((id) => [RULE[id].name, ...(ALSO[id] ?? [])]);
}

const patterns = new Map<string, Formula>();
function pattern(text: string): Formula {
  let own = patterns.get(text);
  if (!own) {
    own = formulaOf(text)!;
    patterns.set(text, own);
  }
  return own;
}

type Bound = Readonly<Record<string, Formula | string>>;

/** What A, B, C and x have to be for a formula to have a pattern's form. */
function match(want: Formula, own: Formula, bound: Bound): Bound | null {
  if (want.is === "atom") {
    const before = bound[want.name];
    if (before === undefined) return { ...bound, [want.name]: own };
    return typeof before !== "string" && same(before, own) ? bound : null;
  }
  if (want.is !== own.is) return null;
  if (want.is === "bottom") return bound;
  if (want.is === "not") return match(want.of, (own as typeof want).of, bound);
  if (want.is === "all" || want.is === "some") {
    const { variable, of } = own as Quantified;
    const before = bound[want.variable];
    if (before !== undefined && before !== variable) return null;
    return match(want.of, of, { ...bound, [want.variable]: variable });
  }
  if (want.is === "equal") return null;
  const [wanted, { left, right }] = [want as Binary, own as Binary];
  const half = match(wanted.left, left, bound);
  return half && match(wanted.right, right, half);
}

/** A pattern filled in; null when it has a letter nothing was found for. */
function fill(want: Formula, bound: Bound): Formula | null {
  switch (want.is) {
    case "atom":
      return (bound[want.name] as Formula | undefined) ?? null;
    case "bottom":
    case "equal":
      return want;
    case "not": {
      const of = fill(want.of, bound);
      return of && { ...want, of };
    }
    case "all":
    case "some": {
      const of = fill(want.of, bound);
      return of && { ...want, of, variable: bound[want.variable] as string };
    }
    default: {
      const left = fill(want.left, bound);
      const right = fill(want.right, bound);
      return left && right && { ...want, left, right };
    }
  }
}

function* orders<T>(all: readonly T[]): Generator<T[]> {
  if (!all.length) return yield [];
  for (let i = 0; i < all.length; i++)
    for (const rest of orders([...all.slice(0, i), ...all.slice(i + 1)]))
      yield [all[i], ...rest];
}

const matchSource = (
  want: Pattern,
  source: Source,
  bound: Bound,
): Bound | null | false => {
  if (typeof want === "string")
    return !isSubproof(source) && match(pattern(want), source, bound);
  if (!isSubproof(source)) return false;
  const half = match(pattern(want[0]), source[0], bound);
  return half && match(pattern(want[1]), source[1], half);
};

export type Outcome =
  | { ok: true }
  | {
      ok: false;
      /** What the rule does give from these lines, when that is one thing or two. */
      gives: Formula[];
    };

const isQuantified = (formula: Formula, is: "all" | "some"): formula is Quantified =>
  formula.is === is;

/**
 * Whether a rule leads from what is cited to a formula, by form alone: the rules about names have
 * a condition on the rest of the proof as well, which `check` looks at.
 */
export function apply(
  id: RuleId,
  sources: readonly Source[],
  result: Formula,
): Outcome {
  const gives = new Map<string, Formula>();
  const no = (): Outcome => ({ ok: false, gives: [...gives.values()] });
  const lines = sources.filter((own) => !isSubproof(own)) as Formula[];
  const [first, second] = lines;
  switch (id) {
    case "equalI":
      return { ok: result.is === "equal" && result.left === result.right, gives: [] };
    case "allE":
      return {
        ok: isQuantified(first, "all") && instanceName(first, result) !== undefined,
        gives: [],
      };
    case "someI":
      return {
        ok: isQuantified(result, "some") && instanceName(result, first) !== undefined,
        gives: [],
      };
    case "allI":
      return {
        ok: isQuantified(result, "all") && instanceName(result, first) !== undefined,
        gives: [],
      };
    case "someE": {
      const [assumption, last] = sources.find(isSubproof)!;
      if (!isQuantified(first, "some") || instanceName(first, assumption) === undefined)
        return no();
      return same(last, result) ? { ok: true } : { ok: false, gives: [last] };
    }
    case "equalE":
      return {
        ok:
          (first.is === "equal" && swapped(first.left, first.right, second, result)) ||
          (second.is === "equal" && swapped(second.left, second.right, first, result)),
        gives: [],
      };
  }
  for (const { from, gives: end } of RULE[id].shapes)
    for (const order of orders(sources)) {
      const bound = from.reduce<Bound | null | false>(
        (own, want, i) => own && matchSource(want, order[i], own),
        {},
      );
      if (!bound) continue;
      if (match(pattern(end), result, bound)) return { ok: true };
      const made = fill(pattern(end), bound);
      if (made) gives.set(key(made), made);
    }
  return no();
}

/** Whether two formulas differ only in having one of two names where the other has the other. */
function swapped(a: string, b: string, from: Formula, to: Formula): boolean {
  const one = (left: string, right: string, x: string, y: string) =>
    left === right || (left === x && right === y);
  const all = (x: string, y: string, left: Formula, right: Formula): boolean => {
    if (left.is !== right.is) return false;
    switch (left.is) {
      case "bottom":
        return true;
      case "atom": {
        const own = right as typeof left;
        return (
          left.name === own.name &&
          left.terms.length === own.terms.length &&
          left.terms.every((term, i) => one(term, own.terms[i], x, y))
        );
      }
      case "equal": {
        const own = right as typeof left;
        return one(left.left, own.left, x, y) && one(left.right, own.right, x, y);
      }
      case "not":
        return all(x, y, left.of, (right as typeof left).of);
      case "all":
      case "some": {
        const own = right as typeof left;
        return left.variable === own.variable && all(x, y, left.of, own.of);
      }
      default: {
        const own = right as typeof left;
        return all(x, y, left.left, own.left) && all(x, y, left.right, own.right);
      }
    }
  };
  return all(a, b, from, to) || all(b, a, from, to);
}

/** Everything a rule gives from these lines, leaving out what it could give without limit. */
export function results(id: RuleId, sources: readonly Source[]): Formula[] {
  const probe: Formula = { is: "atom", name: "A?", terms: [] };
  const outcome = apply(id, sources, probe);
  return outcome.ok ? [] : outcome.gives;
}

/** What ∀E gives with each of these names. */
export const instancesOf = (formula: Formula, all: readonly string[]): Formula[] =>
  formula.is === "all" ? all.map((name) => instance(formula, name)) : [];
