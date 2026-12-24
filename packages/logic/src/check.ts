import {
  formulaOf,
  instanceName,
  names,
  same,
  type Formula,
  type Quantified,
} from "./formula.js";
import type { ProofDoc, RuleId } from "./model.js";
import { apply, CITES, isSubproof, ruleIn, type Source } from "./rules.js";

/** One thing a line cites: a line, or a subproof with its first and last line. From 1 up. */
export type Cite = { line: number } | { from: number; to: number };

export type Problem =
  /** The formula can't be read; the app reads it again to say why. */
  | { why: "formula" }
  | { why: "unknown-rule"; text: string }
  | { why: "rule-off"; rule: RuleId }
  | { why: "cites"; rule: RuleId; lines: number; subproofs: number }
  | { why: "unreadable-cite"; text: string }
  | { why: "no-line"; line: number }
  /** It cites itself or a line below. */
  | { why: "later"; line: number }
  /** The line is in a subproof that has ended. */
  | { why: "closed"; line: number }
  | {
      why: "no-subproof";
      from: number;
      to: number;
      /** Where the one from there ends. */ end?: number;
    }
  | { why: "still-open"; from: number; to: number }
  | { why: "bad-source"; line: number }
  /** The rule does give something from these lines. */
  | { why: "gives"; rule: RuleId; gives: Formula[] }
  | { why: "shape"; rule: RuleId; cites: Cite[] }
  /** A name that has to stand for anything is in an assumption that is still open. */
  | { why: "name-open"; rule: RuleId; name: string; line: number }
  /** Or is left in the result, or in the line with ∃. */
  | { why: "name-left"; rule: RuleId; name: string; line: number };

export type Verdict =
  | { is: "good" }
  /** Not there yet: no formula or no rule. */
  | { is: "open" }
  | { is: "bad"; problem: Problem };

/** A line of a whole proof, the premises included. */
export interface FullLine {
  depth: number;
  text: string;
  formula: Formula | null;
  /** "PR", "AS", a rule, or null when what was typed is none. */
  rule: "PR" | "AS" | RuleId | null;
  typed: string;
  cites: string;
}

export interface Checked {
  lines: FullLine[];
  verdicts: Verdict[];
  /** For each line the subproofs it is in, by the index of their first line. */
  scopes: number[][];
  conclusion: Formula | null;
  done: boolean;
}

export const premisesOf = (doc: Pick<ProofDoc, "premises">): string[] =>
  doc.premises.filter((text) => text.trim());

export function fullLines(doc: ProofDoc): FullLine[] {
  return [
    ...premisesOf(doc).map((text): FullLine => ({
      depth: 0,
      text,
      formula: formulaOf(text),
      rule: "PR",
      typed: "PR",
      cites: "",
    })),
    ...doc.lines.map(({ depth, text, rule, cites }): FullLine => ({
      depth,
      text,
      formula: formulaOf(text),
      rule: rule === "AS" ? "AS" : ruleIn(rule, doc.rules),
      typed: rule,
      cites,
    })),
  ];
}

/** The subproofs each line is in. An assumption always starts one. */
export function scopesOf(
  lines: readonly Pick<FullLine, "depth" | "rule">[],
): number[][] {
  let open: number[] = [];
  return lines.map(({ depth, rule }, i) => {
    open = rule === "AS" ? [...open.slice(0, depth - 1), i] : open.slice(0, depth);
    return open;
  });
}

/** The last line of the subproof that starts at a line. */
export function endOf(scopes: readonly number[][], start: number): number {
  let end = start;
  while (scopes[end + 1]?.includes(start)) end++;
  return end;
}

export const DASH = "–";

export function readCites(text: string): Cite[] | { unreadable: string } {
  const parts = text
    .replace(/\s*[-–—]\s*/g, DASH)
    .split(/[\s,;]+/)
    .filter(Boolean);
  const cites: Cite[] = [];
  for (const part of parts) {
    const own = /^(\d{1,4})(?:–(\d{1,4}))?$/.exec(part);
    if (!own) return { unreadable: part };
    cites.push(own[2] ? { from: +own[1], to: +own[2] } : { line: +own[1] });
  }
  return cites;
}

export const writeCite = (cite: Cite): string =>
  "line" in cite ? `${cite.line}` : `${cite.from}${DASH}${cite.to}`;
export const writeCites = (cites: readonly Cite[]): string =>
  cites.map(writeCite).join(", ");

const startsWith = (all: readonly number[], first: readonly number[]) =>
  first.every((own, i) => all[i] === own);

/** Whether line `from` can still be used at line `at`, both counted from 0. */
export const canUse = (scopes: readonly number[][], from: number, at: number) =>
  from < at && startsWith(scopes[at], scopes[from]);

/** Whether the subproof that starts at a line has ended before `at`, next to where that is. */
export const canUseSubproof = (
  scopes: readonly number[][],
  start: number,
  at: number,
) =>
  start < at &&
  !scopes[at].includes(start) &&
  startsWith(scopes[at], scopes[start].slice(0, -1));

export function check(doc: ProofDoc): Checked {
  const lines = fullLines(doc);
  const scopes = scopesOf(lines);
  const verdicts = lines.map((line, i): Verdict => {
    if (!line.text.trim()) return { is: "open" };
    const problem = !line.formula
      ? ({ why: "formula" } as const)
      : line.rule === "PR" || line.rule === "AS"
        ? null
        : line.typed.trim()
          ? checkLine(lines, scopes, i, doc)
          : "open";
    return problem === "open"
      ? { is: "open" }
      : problem
        ? { is: "bad", problem }
        : { is: "good" };
  });
  const conclusion = formulaOf(doc.conclusion);
  const last = lines.at(-1);
  return {
    lines,
    verdicts,
    scopes,
    conclusion,
    done:
      conclusion !== null &&
      last?.depth === 0 &&
      last.formula !== null &&
      same(last.formula, conclusion) &&
      verdicts.every(({ is }) => is === "good"),
  };
}

function checkLine(
  lines: readonly FullLine[],
  scopes: readonly number[][],
  at: number,
  doc: ProofDoc,
): Problem | null {
  const { rule, typed, cites: text } = lines[at];
  const formula = lines[at].formula!;
  if (!rule) return { why: "unknown-rule", text: typed };
  if (rule === "PR" || rule === "AS") return null;
  if (doc.rules.off.includes(rule)) return { why: "rule-off", rule };
  const cites = readCites(text);
  if ("unreadable" in cites) return { why: "unreadable-cite", text: cites.unreadable };

  const sources: Source[] = [];
  for (const cite of cites) {
    const [from, to] = "line" in cite ? [cite.line, cite.line] : [cite.from, cite.to];
    const missing = [from, to].find((own) => own < 1 || own > lines.length);
    if (missing !== undefined) return { why: "no-line", line: missing };
    const [first, last] = [from - 1, to - 1];
    if ("line" in cite) {
      if (first >= at) return { why: "later", line: from };
      if (!canUse(scopes, first, at)) return { why: "closed", line: from };
      const own = lines[first].formula;
      if (!own) return { why: "bad-source", line: from };
      sources.push(own);
      continue;
    }
    if (lines[first].rule !== "AS") return { why: "no-subproof", from, to };
    const end = endOf(scopes, first);
    if (scopes[at].includes(first)) return { why: "still-open", from, to };
    if (first >= at) return { why: "later", line: from };
    if (end !== last) return { why: "no-subproof", from, to, end: end + 1 };
    if (!canUseSubproof(scopes, first, at)) return { why: "closed", line: from };
    const assumption = lines[first].formula;
    const result = lines[last].formula;
    if (!assumption) return { why: "bad-source", line: from };
    if (!result) return { why: "bad-source", line: to };
    sources.push([assumption, result]);
  }
  const { lines: many, subproofs } = CITES[rule];
  if (
    sources.filter(isSubproof).length !== subproofs ||
    sources.length !== many + subproofs
  )
    return { why: "cites", rule, lines: many, subproofs };

  const outcome = apply(rule, sources, formula);
  if (!outcome.ok)
    return outcome.gives.length && outcome.gives.length < 3
      ? { why: "gives", rule, gives: outcome.gives }
      : { why: "shape", rule, cites };
  if (rule !== "allI" && rule !== "someE") return null;

  // The name has to stand for anyone: nothing else may be known about it.
  const line = sources.find((own) => !isSubproof(own)) as Formula;
  const subproof = sources.find(isSubproof);
  const name = subproof
    ? instanceName(line as Quantified, subproof[0])
    : instanceName(formula as Quantified, line);
  if (!name) return null;
  if (names([formula]).includes(name))
    return { why: "name-left", rule, name, line: at + 1 };
  if (subproof && names([line]).includes(name)) {
    const cite = cites.find((own) => "line" in own) as { line: number };
    return { why: "name-left", rule, name, line: cite.line };
  }
  const open = openAt(lines, scopes, at).find((own) =>
    names([lines[own].formula!]).includes(name),
  );
  return open === undefined ? null : { why: "name-open", rule, name, line: open + 1 };
}

/** The premises and the assumptions a line stands under. */
export const openAt = (
  lines: readonly FullLine[],
  scopes: readonly number[][],
  at: number,
): number[] => [
  ...lines.flatMap(({ rule, formula }, i) => (rule === "PR" && formula ? [i] : [])),
  ...scopes[at].filter((i) => i < at && lines[i].formula),
];
