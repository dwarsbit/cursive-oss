import { premisesOf, type Checked } from "./check.js";
import { type Connective, type Formula } from "./formula.js";
import { hint, lineOf } from "./hint.js";
import { emptyProof, type Line, type ProofDoc } from "./model.js";
import { findWorld } from "./models.js";

/** Numbers that look random and are the same on every run. */
export function dice(seed: number) {
  let state = seed;
  return (below: number) => {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    return Math.floor((state / 2 ** 32) * below);
  };
}

export function someFormula(
  roll: (below: number) => number,
  depth: number,
  letters = "PQR",
): Formula {
  if (depth <= 0 || roll(5) === 0)
    return { is: "atom", name: letters[roll(letters.length)], terms: [] };
  if (roll(4) === 0) return { is: "not", of: someFormula(roll, depth - 1, letters) };
  const is = (["and", "or", "if", "if", "iff"] satisfies Connective[])[roll(5)];
  return {
    is,
    left: someFormula(roll, depth - 1, letters),
    right: someFormula(roll, depth - 1, letters),
  };
}

/** A proof written out: "| " for each subproof, then the formula, a rule and what it cites. */
export function proof(text: string, premises: string[], conclusion: string): ProofDoc {
  const lines = text
    .split("\n")
    .filter((line) => line.trim())
    .map((line): Line => {
      const [, bars, formula, rule = "", cites = ""] =
        /^\s*((?:\| )*)(.*?)(?: {2,}(\S+)(?: (.*))?)?$/.exec(line)!;
      return { depth: bars.length / 2, text: formula, rule, cites };
    });
  return { ...emptyProof("Test"), premises, conclusion, lines };
}

/** Does what each hint says until the proof is done or there is no hint. */
export function follow(start: ProofDoc, most = 150): { doc: ProofDoc; end: string } {
  let doc = start;
  for (let i = 0; i < most; i++) {
    const found = hint(doc);
    if (found.is !== "step") return { doc, end: found.is };
    doc = { ...doc, lines: [...doc.lines, lineOf(found.step, doc)] };
  }
  return { doc, end: "too long" };
}

export const written = (doc: ProofDoc): string =>
  [
    ...premisesOf(doc).map((text) => `${text}  PR`),
    ...doc.lines.map(
      ({ depth, text, rule, cites }) =>
        `${"| ".repeat(depth)}${text}  ${rule} ${cites}`,
    ),
  ]
    .map((line, i) => `${i + 1} ${line}`)
    .join("\n");

/**
 * Whether each good line is true wherever what it stands under is: the rules checked against small
 * worlds, not against themselves. Returns the first line that isn't.
 */
export function unsound(checked: Checked, most = 3): number | null {
  const { lines, verdicts, scopes } = checked;
  // A line can only be as good as what it cites, so stop at the first that isn't.
  const until = verdicts.findIndex(({ is }) => is !== "good");
  for (let at = 0; at < (until < 0 ? lines.length : until); at++) {
    const under = lines
      .filter(({ rule }, i) => rule === "PR" || scopes[at].includes(i))
      .map(({ formula }) => formula!);
    const against = findWorld(
      [...under, { is: "not", of: lines[at].formula! }],
      most,
      400,
    );
    if (against.world) return at + 1;
  }
  return null;
}
