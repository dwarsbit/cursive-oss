import { nullableIn, type Rule, type Rules } from "./grammar.js";
import { TooLarge } from "./model.js";

/** One step of a conversion of the rules, and the rules after it. */
export type Rewriting = { after: Rules } & (
  | { why: "start"; variable: string; fresh: string }
  /** These can be empty, can be reached by a rule to one variable, … */
  | { why: "empty" | "unit" | "barren" | "unreachable"; about: string[] }
  | { why: "terminals"; about: string[] }
  | { why: "long"; about: string[] }
  /** A rule of `variable` began with `other`, whose rules take its place. */
  | { why: "substitute"; variable: string; other: string }
  | { why: "recursion"; variable: string; fresh: string }
  | { why: "factor"; variable: string; prefix: string[]; fresh: string }
);

const MOST_RULES = 1_000;

const same = (a: Rule, b: Rule) => keyOf(a) === keyOf(b);
const keyOf = ({ left, right }: Rule) => `${left.join("\n")}\n\n${right.join("\n")}`;

function tidy(rules: readonly Rule[]): Rule[] {
  const found = new Map(rules.map((rule) => [keyOf(rule), rule]));
  if (found.size > MOST_RULES) throw new TooLarge();
  return [...found.values()];
}

const to = (left: string, right: readonly string[]): Rule => ({
  left: [left],
  right: [...right],
});

const isUnit = ({ right }: Rule, { variables }: Rules) =>
  right.length === 1 && variables.has(right[0]);

const symbolsOf = ({ rules, variables, start }: Rules) =>
  new Set([
    start,
    ...variables,
    ...rules.flatMap(({ left, right }) => [...left, ...right]),
  ]);

/** A variable the rules don't have: `near` with a prime, or else a letter that is free. */
export function freshVariable(grammar: Rules, near?: string): string {
  const used = symbolsOf(grammar);
  if (near) {
    let name = `${near}'`;
    while (used.has(name)) name += "'";
    return name;
  }
  for (let primes = ""; ; primes += "'")
    for (let i = 0; i < 26; i++) {
      const name = String.fromCharCode(65 + i) + primes;
      if (!used.has(name)) return name;
    }
}

/** Collects the steps, and the rules as they are now. */
class Rewriter {
  steps: Rewriting[] = [];
  constructor(public now: Rules) {}

  private set(rules: readonly Rule[], change: Partial<Rules> = {}): Rules {
    this.now = { ...this.now, ...change, rules: tidy(rules) };
    return this.now;
  }

  private add(...names: string[]) {
    this.now = { ...this.now, variables: new Set([...this.now.variables, ...names]) };
  }

  empty() {
    const nullable = nullableIn(this.now.rules);
    if (
      !this.now.rules.some(
        ({ left, right }) => !right.length && left[0] !== this.now.start,
      ) &&
      !nullable.has(this.now.start)
    )
      return;
    const { start, rules } = this.now;
    // A start variable that is also used inside a rule can't keep its empty rule.
    if (nullable.has(start)) {
      if (rules.some(({ right }) => right.includes(start))) {
        const fresh = freshVariable(this.now, start);
        this.add(fresh);
        const after = this.set([to(fresh, [start]), ...rules], { start: fresh });
        this.steps.push({ why: "start", variable: start, fresh, after });
        nullable.add(fresh);
      } else if (
        !rules.some(({ left, right }) => !right.length && left[0] !== start) &&
        nullable.size === 1
      )
        return;
    }
    const without = this.now.rules.flatMap(({ left, right }) => {
      const places = right.flatMap((symbol, i) => (nullable.has(symbol) ? [i] : []));
      if (places.length > 10) throw new TooLarge();
      return Array.from({ length: 2 ** places.length }, (_, gone) =>
        to(
          left[0],
          right.filter((_, i) => {
            const at = places.indexOf(i);
            return at < 0 || !((gone >> at) & 1);
          }),
        ),
      ).filter((rule) => rule.right.length && !same(rule, to(left[0], left)));
    });
    if (nullable.has(this.now.start)) without.push(to(this.now.start, []));
    this.steps.push({
      why: "empty",
      about: [...nullable].filter((v) => v !== this.now.start || v === start),
      after: this.set(without),
    });
  }

  unit() {
    const { rules, variables } = this.now;
    const units = rules.filter((rule) => isUnit(rule, this.now));
    if (!units.length) return;
    const after = [...variables].flatMap((variable) => {
      // Everything reached by rules to one variable, itself first.
      const reached = [variable];
      for (const v of reached)
        for (const { left, right } of units)
          if (left[0] === v && !reached.includes(right[0])) reached.push(right[0]);
      return reached.flatMap((v) =>
        rules
          .filter((rule) => rule.left[0] === v && !isUnit(rule, this.now))
          .filter(({ right }) => right.length || v === variable)
          .map(({ right }) => to(variable, right)),
      );
    });
    this.steps.push({
      why: "unit",
      about: units.map(({ left, right }) => `${left[0]} → ${right[0]}`),
      after: this.set(after),
    });
  }

  useless() {
    const { rules, variables, start } = this.now;
    const makes = new Set<string>();
    for (let size = -1; size !== makes.size;) {
      size = makes.size;
      for (const { left, right } of rules)
        if (right.every((s) => !variables.has(s) || makes.has(s))) makes.add(left[0]);
    }
    const barren = [...variables].filter((v) => !makes.has(v));
    if (barren.length) {
      const kept = rules.filter(({ left, right }) =>
        [...left, ...right].every((s) => !variables.has(s) || makes.has(s)),
      );
      this.steps.push({
        why: "barren",
        about: barren,
        // No word at all: a rule that never ends says that.
        after: this.set(makes.has(start) ? kept : [to(start, [start])], {
          variables: new Set([start, ...makes]),
        }),
      });
      if (!makes.has(start)) return;
    }
    this.unreachable();
  }

  unreachable() {
    const { rules, variables, start } = this.now;
    const reached = new Set([start]);
    for (const v of reached)
      for (const { left, right } of rules)
        if (left[0] === v) for (const s of right) if (variables.has(s)) reached.add(s);
    const gone = [...variables].filter((v) => !reached.has(v));
    if (!gone.length) return;
    this.steps.push({
      why: "unreachable",
      about: gone,
      after: this.set(
        rules.filter(({ left }) => reached.has(left[0])),
        { variables: reached },
      ),
    });
  }

  clean() {
    this.empty();
    this.unit();
    this.useless();
  }

  /** In a side of two or more symbols, only variables. */
  terminals() {
    const { variables } = this.now;
    const named = new Map<string, string>();
    const own: Rule[] = [];
    const rules = this.now.rules.map(({ left, right }) =>
      right.length < 2
        ? to(left[0], right)
        : to(
            left[0],
            right.map((symbol) => {
              if (variables.has(symbol)) return symbol;
              const known = named.get(symbol);
              if (known) return known;
              const big = symbol.toUpperCase();
              const used = symbolsOf(this.now);
              const fresh =
                [...symbol].length === 1 && big !== symbol && !used.has(big)
                  ? big
                  : freshVariable(this.now);
              this.add(fresh);
              named.set(symbol, fresh);
              own.push(to(fresh, [symbol]));
              return fresh;
            }),
          ),
    );
    if (own.length)
      this.steps.push({
        why: "terminals",
        about: own.map(({ left, right }) => `${left[0]} → ${right[0]}`),
        after: this.set([...rules, ...own]),
      });
  }

  /** No side longer than two. */
  long() {
    const made: string[] = [];
    // Two rules that end the same share the variable for that end.
    const ends = new Map<string, string>();
    const rest: Rule[] = [];
    const cut = (left: string, right: string[]): Rule => {
      if (right.length <= 2) return to(left, right);
      const end = right.slice(1);
      let name = ends.get(end.join("\n"));
      if (!name) {
        name = freshVariable(this.now);
        this.add(name);
        made.push(name);
        ends.set(end.join("\n"), name);
        rest.push(cut(name, end));
      }
      return to(left, [right[0], name]);
    };
    const rules = this.now.rules.map(({ left, right }) => cut(left[0], right));
    if (made.length)
      this.steps.push({
        why: "long",
        about: made,
        after: this.set([...rules, ...rest.sort((a, b) => order(made, a, b))]),
      });
  }

  recursion() {
    if (!leftRecursive(this.now).size) return;
    // With these gone, only a side's first symbol matters.
    if (nullableIn(this.now.rules).size) {
      this.empty();
      this.unit();
    }
    this.useless();
    const variables = [...new Set(this.now.rules.map(({ left }) => left[0]))];
    for (const [i, variable] of variables.entries()) {
      for (const other of variables.slice(0, i)) {
        const loops = leftReach(this.now, other).has(variable);
        const begins = (rule: Rule) =>
          rule.left[0] === variable && rule.right[0] === other;
        if (!loops || !this.now.rules.some(begins)) continue;
        const { rules } = this.now;
        const after = rules.flatMap((rule) =>
          begins(rule)
            ? rules
                .filter(({ left }) => left[0] === other)
                .map(({ right }) => to(variable, [...right, ...rule.right.slice(1)]))
            : [rule],
        );
        this.steps.push({
          why: "substitute",
          variable,
          other,
          after: this.set(after),
        });
      }
      const own = this.now.rules.filter(({ left }) => left[0] === variable);
      const loops = own.filter(({ right }) => right[0] === variable);
      if (!loops.length) continue;
      const fresh = freshVariable(this.now, variable);
      this.add(fresh);
      const made = [
        ...own
          .filter(({ right }) => right[0] !== variable)
          .map(({ right }) => to(variable, [...right, fresh])),
        ...loops
          .filter(({ right }) => right.length > 1)
          .map(({ right }) => to(fresh, [...right.slice(1), fresh])),
        to(fresh, []),
      ];
      const at = this.now.rules.indexOf(own[0]);
      const others = this.now.rules.filter((rule) => !own.includes(rule));
      others.splice(
        this.now.rules.slice(0, at).filter((rule) => !own.includes(rule)).length,
        0,
        ...made,
      );
      this.steps.push({ why: "recursion", variable, fresh, after: this.set(others) });
    }
    this.unreachable();
  }

  factor() {
    for (let round = 0; round < 200; round++) {
      const found = commonStart(this.now);
      if (!found) return;
      const { variable, group, prefix } = found;
      const fresh = freshVariable(this.now, variable);
      this.add(fresh);
      const rules = this.now.rules.flatMap((rule) =>
        rule === group[0]
          ? [to(variable, [...prefix, fresh])]
          : group.includes(rule)
            ? []
            : [rule],
      );
      const last = rules.findLastIndex(({ left }) => left[0] === variable);
      rules.splice(
        last + 1,
        0,
        ...group.map(({ right }) => to(fresh, right.slice(prefix.length))),
      );
      this.steps.push({
        why: "factor",
        variable,
        prefix,
        fresh,
        after: this.set(rules),
      });
    }
    throw new TooLarge();
  }
}

const order = (names: string[], a: Rule, b: Rule) =>
  names.indexOf(a.left[0]) - names.indexOf(b.left[0]);

/** Rules of one variable that start the same, and what they have in common. */
export function commonStart({ rules, variables }: Rules) {
  for (const variable of variables) {
    const groups = new Map<string, Rule[]>();
    for (const rule of rules)
      if (rule.left[0] === variable && rule.right.length)
        groups.set(rule.right[0], [...(groups.get(rule.right[0]) ?? []), rule]);
    for (const group of groups.values()) {
      if (group.length < 2) continue;
      let size = 1;
      while (
        group.every(
          ({ right }) => size < right.length && right[size] === group[0].right[size],
        )
      )
        size++;
      return { variable, group, prefix: group[0].right.slice(0, size) };
    }
  }
  return null;
}

/** The variables a variable can begin with, after one or more rules. */
function leftReach({ rules, variables }: Rules, from: string): Set<string> {
  const nullable = nullableIn(rules);
  const reached = new Set<string>();
  const queue = [from];
  for (const v of queue)
    for (const { left, right } of rules) {
      if (left[0] !== v) continue;
      for (const symbol of right) {
        if (!variables.has(symbol)) break;
        if (!reached.has(symbol)) {
          reached.add(symbol);
          queue.push(symbol);
        }
        if (!nullable.has(symbol)) break;
      }
    }
  return reached;
}

/** The variables that can begin with themselves, which a parser from the top can't have. */
export const leftRecursive = (grammar: Rules): Set<string> =>
  new Set([...grammar.variables].filter((v) => leftReach(grammar, v).has(v)));

export type RulesConversion = "clean" | "normal" | "recursion" | "factor";

/** Rewrites a context-free grammar step by step; no steps when there is nothing to change. */
export function rewrite(grammar: Rules, how: RulesConversion) {
  const rewriter = new Rewriter(grammar);
  if (how === "clean" || how === "normal") rewriter.clean();
  if (how === "normal") {
    rewriter.terminals();
    rewriter.long();
  }
  if (how === "recursion") rewriter.recursion();
  if (how === "factor") rewriter.factor();
  return { steps: rewriter.steps, result: rewriter.now };
}
