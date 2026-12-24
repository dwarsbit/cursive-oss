import { EPSILON, type Split } from "./model.js";

/** A rule: the left side can become the right side. An empty right side is the empty word. */
export interface Rule {
  left: string[];
  right: string[];
}

/** The rules a conversion or a parser works on. A symbol is a variable or a terminal. */
export interface Rules {
  start: string;
  rules: Rule[];
  variables: ReadonlySet<string>;
}

export interface Problem {
  line: number;
  /** No arrow, nothing before it, or nothing before it that can be replaced. */
  why: "arrow" | "left" | "variable";
}

/** What a grammar's text says. Lines with a problem are left out of the rules. */
export interface Grammar extends Rules {
  /** The line each rule is on, counted from 0. */
  lines: number[];
  /** In the order they appear. */
  terminals: string[];
  /** Whether spaces separate the symbols, so one can be longer than a character. */
  spaced: boolean;
  problems: Problem[];
}

const EMPTY = new Set([EPSILON, "λ"]);
const ARROW = /→|⟶|->|::=/u;
const UPPER = /^\p{Lu}/u;

/** Cuts at every `|` that has no backslash before it. */
function alternatives(text: string): string[] {
  const parts = [""];
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "|") parts.push("");
    else {
      if (text[i] === "\\" && i + 1 < text.length) parts[parts.length - 1] += text[i++];
      parts[parts.length - 1] += text[i];
    }
  }
  return parts;
}

/** The symbols of one side, and which of them a backslash makes a terminal. */
function symbolsIn(side: string, spaced: boolean, literal: Set<string>): string[] {
  const found: string[] = [];
  const plain = (text: string) => text.replace(/\\(.)/gsu, "$1");
  const parts = spaced
    ? side.split(/\s+/)
    : (side.match(/\\.['’′]*|[^\s\\]['’′]*|\\/gsu) ?? []);
  for (const part of parts) {
    if (!part || EMPTY.has(part)) continue;
    const symbol = plain(part);
    if (part.startsWith("\\")) literal.add(symbol);
    found.push(symbol);
  }
  return found;
}

export function readGrammar(text: string, split: Split = "auto"): Grammar {
  const problems: Problem[] = [];
  const raw: Array<{ line: number; left: string; right: string }> = [];
  let above: string | null = null;
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const arrow = ARROW.exec(line);
    // A line that starts with | goes on with the rule above it.
    const more = !arrow && above !== null ? /^\s*\|/.exec(line) : null;
    if (!arrow && !more) return problems.push({ line: i, why: "arrow" });
    const left: string = arrow ? line.slice(0, arrow.index).trim() : above!;
    if (!left) return problems.push({ line: i, why: "left" });
    above = left;
    const rest = line.slice(arrow ? arrow.index + arrow[0].length : more![0].length);
    for (const right of alternatives(rest)) raw.push({ line: i, left, right });
  });

  const spaced =
    split === "auto"
      ? raw.some(({ left, right }) =>
          [left, right].some((side) => /\S\s+\S/.test(side.trim())),
        )
      : split === "spaces";
  const literal = new Set<string>();
  const all = raw.map(({ line, left, right }) => ({
    line,
    left: symbolsIn(left, spaced, new Set()),
    right: symbolsIn(right, spaced, literal),
  }));
  // Those with rules first, in the order of the rules: a table reads as the grammar does.
  const variables = new Set([
    ...all.flatMap(({ left }) =>
      left.length === 1 ? left : left.filter((symbol) => UPPER.test(symbol)),
    ),
    ...all.flatMap(({ right }) =>
      right.filter((symbol) => UPPER.test(symbol) && !literal.has(symbol)),
    ),
  ]);
  const good = all.filter(({ line, left }) => {
    if (left.some((symbol) => variables.has(symbol))) return true;
    if (!problems.some((problem) => problem.line === line))
      problems.push({ line, why: left.length ? "variable" : "left" });
    return false;
  });
  const terminals = new Set(
    good.flatMap(({ left, right }) =>
      [...left, ...right].filter((symbol) => !variables.has(symbol)),
    ),
  );
  return {
    start: good[0]?.left.find((symbol) => variables.has(symbol)) ?? "",
    rules: good.map(({ left, right }) => ({ left, right })),
    lines: good.map(({ line }) => line),
    variables,
    terminals: [...terminals],
    spaced,
    problems: problems.sort((a, b) => a.line - b.line),
  };
}

const isShort = (symbol: string) => /^.['’′]*$/su.test(symbol);

/** Whether symbols can only be told apart with spaces between them. */
export const needsSpaces = ({ rules }: Pick<Rules, "rules">): boolean =>
  rules.some(({ left, right }) => [...left, ...right].some((s) => !isShort(s)));

/** Symbols as text `readGrammar` reads back; nothing is ε. */
export function writeSide(
  side: readonly string[],
  variables: ReadonlySet<string>,
  spaced: boolean,
): string {
  if (!side.length) return EPSILON;
  return side
    .map((symbol) => {
      const text = symbol.replace(/[|\\ελ]/gu, "\\$&");
      return UPPER.test(symbol) && !variables.has(symbol) ? `\\${text}` : text;
    })
    .join(spaced ? " " : "");
}

export const writeRule = (
  { left, right }: Rule,
  { variables }: Pick<Rules, "variables">,
  spaced: boolean,
): string =>
  `${writeSide(left, variables, spaced)} → ${writeSide(right, variables, spaced)}`;

/** The rules as text, one on each line, with those of the start variable first. */
export function writeGrammar(grammar: Rules, spaced = needsSpaces(grammar)): string {
  const first = grammar.rules.findIndex(({ left }) => left.includes(grammar.start));
  const own = grammar.rules[first]?.left.join("\n");
  const isFirst = (rule: Rule) => rule.left.join("\n") === own;
  return [
    ...grammar.rules.filter(isFirst),
    ...grammar.rules.filter((rule) => !isFirst(rule)),
  ]
    .map((rule) => writeRule(rule, grammar, spaced))
    .join("\n");
}

export type GrammarKind =
  "right-linear" | "left-linear" | "context-free" | "unrestricted";

export const isContextFree = ({ rules }: Pick<Rules, "rules">): boolean =>
  rules.every(({ left }) => left.length === 1);

/** The simplest kind a grammar is of; both linear kinds are the regular ones. */
export function grammarKind({
  rules,
  variables,
}: Pick<Rules, "rules" | "variables">): GrammarKind {
  if (!isContextFree({ rules })) return "unrestricted";
  const only = (at: (right: string[]) => number) =>
    rules.every(({ right }) =>
      right.every((symbol, i) => !variables.has(symbol) || i === at(right)),
    );
  if (only((right) => right.length - 1)) return "right-linear";
  if (only(() => 0)) return "left-linear";
  return "context-free";
}

/** Variables without a rule: they can never be replaced. */
export const withoutRules = ({ rules, variables }: Rules): string[] =>
  isContextFree({ rules })
    ? [...variables].filter((v) => !rules.some(({ left }) => left[0] === v))
    : [];

/** The symbols of a word: the longest terminals that fit, and a character where none does. */
export function readWord(word: string, { terminals }: Pick<Grammar, "terminals">) {
  const long = [...terminals].sort((a, b) => b.length - a.length);
  const found: string[] = [];
  let rest = word.trimStart();
  while (rest) {
    const next = long.find((terminal) => rest.startsWith(terminal)) ?? [...rest][0];
    found.push(next);
    rest = rest.slice(next.length).trimStart();
  }
  return found;
}

/** The mark after a word, for a parser to see that it ends. */
export const endOf = ({ rules }: Pick<Rules, "rules">): string =>
  rules.some(({ right }) => right.includes("$")) ? "⊣" : "$";

export interface Sets {
  nullable: Set<string>;
  first: Map<string, Set<string>>;
  follow: Map<string, Set<string>>;
}

/** Which variables can become the empty word. */
export function nullableIn(rules: readonly Rule[]): Set<string> {
  const found = new Set<string>();
  for (let grew = true; grew;) {
    grew = false;
    for (const { left, right } of rules)
      if (!found.has(left[0]) && right.every((symbol) => found.has(symbol))) {
        found.add(left[0]);
        grew = true;
      }
  }
  return found;
}

/** The terminals a side can start with, and whether it can be empty. */
export function firstOf(
  side: readonly string[],
  { nullable, first }: Pick<Sets, "nullable" | "first">,
): { first: Set<string>; empty: boolean } {
  const found = new Set<string>();
  for (const symbol of side) {
    for (const own of first.get(symbol) ?? [symbol]) found.add(own);
    if (!nullable.has(symbol)) return { first: found, empty: false };
  }
  return { first: found, empty: true };
}

/** The first and follow sets of a context-free grammar. */
export function setsOf(grammar: Rules): Sets {
  const { rules, variables, start } = grammar;
  const nullable = nullableIn(rules);
  const first = new Map([...variables].map((v) => [v, new Set<string>()]));
  const follow = new Map([...variables].map((v) => [v, new Set<string>()]));
  follow.get(start)?.add(endOf(grammar));
  let grew = true;
  const put = (set: Set<string> | undefined, items: Iterable<string>) => {
    for (const item of items)
      if (set && !set.has(item)) {
        set.add(item);
        grew = true;
      }
  };
  while (grew) {
    grew = false;
    for (const { left, right } of rules)
      put(first.get(left[0]), firstOf(right, { nullable, first }).first);
  }
  grew = true;
  while (grew) {
    grew = false;
    for (const { left, right } of rules)
      right.forEach((symbol, i) => {
        if (!variables.has(symbol)) return;
        const after = firstOf(right.slice(i + 1), { nullable, first });
        put(follow.get(symbol), after.first);
        if (after.empty) put(follow.get(symbol), follow.get(left[0]) ?? []);
      });
  }
  return { nullable, first, follow };
}
