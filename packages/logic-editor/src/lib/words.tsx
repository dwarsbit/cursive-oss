import { currentLanguage, t } from "@scholarkit/i18n";
import { rich, type Part } from "@scholarkit/i18n/react";
import {
  FormulaError,
  readFormula,
  ruleName,
  show,
  writeCites,
  type Doc,
  type Finding,
  type Formula as Written,
  type Hint,
  type Problem,
  type RuleBook,
  type RuleId,
} from "@scholarkit/logic";
import type { ReactNode } from "react";
import { Formula, RuleName } from "../components/Math";

/** "P", "P and Q", "P, Q and R". */
export const listed = (items: readonly string[]): string =>
  new Intl.ListFormat(currentLanguage() === "en" ? "en-GB" : currentLanguage()).format(
    items,
  );

const f: Part = (text) => <Formula text={String(text)} />;
const r: Part = (text) => <RuleName name={String(text)} />;

export const kindLabel = (doc: Doc): string =>
  doc.kind === "proof" ? t("Proof") : t("Truth table");

/** Why a text isn't a formula; null when it is one. */
export function formulaProblem(text: string): ReactNode {
  try {
    readFormula(text);
    return null;
  } catch (error) {
    if (!(error instanceof FormulaError)) throw error;
    const { trouble } = error;
    switch (trouble.why) {
      case "empty":
        return t("Write a formula.");
      case "symbol":
        return rich("<0>{text}</0> means nothing in a formula. Remove it.", [f], {
          text: trouble.text,
        });
      case "open":
        return t("A bracket is still open. Add “)” where it ends.");
      case "close":
        return t("There is a “)” without a “(” before it.");
      case "mixed":
        return rich(
          "Add brackets: with <0>{first}</0> and <0>{second}</0> next to each other, this can be read in two ways.",
          [f],
          { first: trouble.first, second: trouble.second },
        );
      case "missing":
        return trouble.after
          ? rich("A formula is missing after <0>{after}</0>.", [f], {
              after: trouble.after,
            })
          : t("A formula is missing.");
      case "before":
        return rich("A formula is missing before <0>{sign}</0>.", [f], {
          sign: trouble.sign,
        });
      case "extra":
        return rich("A sign such as <0>∧</0> is missing before <0>{text}</0>.", [f], {
          text: trouble.text,
        });
      case "variable":
        return trouble.found
          ? rich(
              "<0>{sign}</0> needs a variable from s to z, and <0>{found}</0> is none.",
              [f],
              { sign: trouble.sign, found: trouble.found },
            )
          : rich("<0>{sign}</0> needs a variable from s to z.", [f], {
              sign: trouble.sign,
            });
      case "free":
        return rich(
          "Nothing says which <0>{variable}</0> this is about. Put <0>∀{variable}</0> or <0>∃{variable}</0> before it, or use a name from a to r.",
          [f],
          { variable: trouble.variable },
        );
    }
  }
}

/** The full name of each rule, and what it does. */
export const RULE_WORDS: Record<RuleId, { name: string; how: ReactNode }> = {
  andI: {
    name: t("Conjunction introduction"),
    how: rich("From <0>A</0> and <0>B</0>, each on its own line, write <0>A ∧ B</0>.", [
      f,
    ]),
  },
  andE: {
    name: t("Conjunction elimination"),
    how: rich("From <0>A ∧ B</0>, write <0>A</0> or <0>B</0>.", [f]),
  },
  orI: {
    name: t("Disjunction introduction"),
    how: rich("From <0>A</0>, write <0>A ∨ B</0> or <0>B ∨ A</0> for any <0>B</0>.", [
      f,
    ]),
  },
  orE: {
    name: t("Disjunction elimination"),
    how: rich(
      "From <0>A ∨ B</0>, a subproof from <0>A</0> to <0>C</0> and one from <0>B</0> to <0>C</0>, write <0>C</0>.",
      [f],
    ),
  },
  ifI: {
    name: t("Conditional introduction"),
    how: rich(
      "From a subproof that goes from <0>A</0> to <0>B</0>, write <0>A → B</0>.",
      [f],
    ),
  },
  ifE: {
    name: t("Conditional elimination"),
    how: rich("From <0>A → B</0> and <0>A</0>, write <0>B</0>.", [f]),
  },
  iffI: {
    name: t("Biconditional introduction"),
    how: rich(
      "From a subproof from <0>A</0> to <0>B</0> and one from <0>B</0> to <0>A</0>, write <0>A ↔ B</0>.",
      [f],
    ),
  },
  iffE: {
    name: t("Biconditional elimination"),
    how: rich("From <0>A ↔ B</0> and one of its sides, write the other side.", [f]),
  },
  notI: {
    name: t("Negation introduction"),
    how: rich("From a subproof that goes from <0>A</0> to <0>⊥</0>, write <0>¬A</0>.", [
      f,
    ]),
  },
  notE: {
    name: t("Negation elimination"),
    how: rich("From <0>¬A</0> and <0>A</0>, write <0>⊥</0>.", [f]),
  },
  X: {
    name: t("Explosion"),
    how: rich("From <0>⊥</0>, write any formula.", [f]),
  },
  IP: {
    name: t("Indirect proof"),
    how: rich("From a subproof that goes from <0>¬A</0> to <0>⊥</0>, write <0>A</0>.", [
      f,
    ]),
  },
  R: {
    name: t("Reiteration"),
    how: rich("Write a line from above again.", [f]),
  },
  DS: {
    name: t("Disjunctive syllogism"),
    how: rich("From <0>A ∨ B</0> and the negation of one side, write the other side.", [
      f,
    ]),
  },
  MT: {
    name: t("Modus tollens"),
    how: rich("From <0>A → B</0> and <0>¬B</0>, write <0>¬A</0>.", [f]),
  },
  DNE: {
    name: t("Double negation elimination"),
    how: rich("From <0>¬¬A</0>, write <0>A</0>.", [f]),
  },
  LEM: {
    name: t("Excluded middle"),
    how: rich(
      "From a subproof from <0>A</0> to <0>B</0> and one from <0>¬A</0> to <0>B</0>, write <0>B</0>.",
      [f],
    ),
  },
  DeM: {
    name: t("De Morgan’s laws"),
    how: rich(
      "Go between <0>¬(A ∨ B)</0> and <0>¬A ∧ ¬B</0>, or between <0>¬(A ∧ B)</0> and <0>¬A ∨ ¬B</0>.",
      [f],
    ),
  },
  allI: {
    name: t("Universal introduction"),
    how: rich(
      "From a line about a name, such as <0>F(a)</0>, write <0>∀x F(x)</0>. No premise or open assumption may be about that name.",
      [f],
    ),
  },
  allE: {
    name: t("Universal elimination"),
    how: rich("From <0>∀x F(x)</0>, write <0>F(a)</0> for any name.", [f]),
  },
  someI: {
    name: t("Existential introduction"),
    how: rich("From a line about a name, such as <0>F(a)</0>, write <0>∃x F(x)</0>.", [
      f,
    ]),
  },
  someE: {
    name: t("Existential elimination"),
    how: rich(
      "From <0>∃x F(x)</0> and a subproof from <0>F(a)</0> to <0>C</0>, write <0>C</0>. The name has to be new, and may not be in <0>C</0>.",
      [f],
    ),
  },
  equalI: {
    name: t("Identity introduction"),
    how: rich("Write <0>a = a</0> for any name, from nothing.", [f]),
  },
  equalE: {
    name: t("Identity elimination"),
    how: rich(
      "From <0>a = b</0> and a line about one of them, write that line about the other.",
      [f],
    ),
  },
  CQ: {
    name: t("Conversion of quantifiers"),
    how: rich(
      "Go between <0>¬∃x F(x)</0> and <0>∀x ¬F(x)</0>, or between <0>¬∀x F(x)</0> and <0>∃x ¬F(x)</0>.",
      [f],
    ),
  },
};

/** What a rule cites, as a sentence. */
export function citesWords(
  rule: string,
  { lines, subproofs }: { lines: number; subproofs: number },
): ReactNode {
  switch (`${lines},${subproofs}`) {
    case "0,0":
      return rich("<0>{rule}</0> cites no lines.", [r], { rule });
    case "1,0":
      return rich("<0>{rule}</0> cites one line, such as 2.", [r], { rule });
    case "2,0":
      return rich("<0>{rule}</0> cites two lines, such as 2, 4.", [r], { rule });
    case "0,1":
      return rich("<0>{rule}</0> cites one subproof, such as 3–5.", [r], { rule });
    case "0,2":
      return rich("<0>{rule}</0> cites two subproofs, such as 3–5, 6–8.", [r], {
        rule,
      });
    case "1,1":
      return rich("<0>{rule}</0> cites a line and a subproof, such as 2, 3–5.", [r], {
        rule,
      });
    default:
      return rich(
        "<0>{rule}</0> cites a line and two subproofs, such as 2, 3–5, 6–8.",
        [r],
        { rule },
      );
  }
}

/** Why a line doesn't follow, and what to do about it. */
export function problemWords(
  problem: Problem,
  line: { text: string },
  book: RuleBook,
): ReactNode {
  const named = "rule" in problem ? ruleName(problem.rule, book) : "";
  switch (problem.why) {
    case "formula":
      return formulaProblem(line.text);
    case "unknown-rule":
      return t("There is no rule “{text}”. Pick one from the rules.", {
        text: problem.text,
      });
    case "rule-off":
      return rich(
        "<0>{rule}</0> is turned off in this proof. Use another rule, or turn it on in the settings.",
        [r],
        { rule: named },
      );
    case "cites":
      return citesWords(named, problem);
    case "unreadable-cite":
      return problem.text === "?"
        ? t("The line it followed from is gone. Say which line it follows from now.")
        : t("“{text}” is no line number. Write lines as 2, 4 and a subproof as 3–5.", {
            text: problem.text,
          });
    case "no-line":
      return t("There is no line {line}.", { line: problem.line });
    case "later":
      return t(
        "Line {line} isn’t above this one. A line follows only from lines above it.",
        { line: problem.line },
      );
    case "closed":
      return t(
        "Line {line} is in a subproof that has ended, so nothing after it can use that line. Cite the whole subproof, or a line outside it.",
        { line: problem.line },
      );
    case "no-subproof":
      return problem.end === undefined
        ? t(
            "No subproof starts on line {from}. A subproof is cited from its assumption to its last line.",
            { from: problem.from },
          )
        : t(
            "The subproof from line {from} ends on line {end}. Cite it as {from}–{end}.",
            {
              from: problem.from,
              end: problem.end,
            },
          );
    case "still-open":
      return t(
        "The subproof {from}–{to} hasn’t ended here. End it first, and write this line after it.",
        { from: problem.from, to: problem.to },
      );
    case "bad-source":
      return t("Line {line} has no formula that can be read yet.", {
        line: problem.line,
      });
    case "gives":
      return problem.gives.length > 1
        ? rich(
            "<0>{rule}</0> gives <1>{first}</1> or <1>{second}</1> from there, not this.",
            [r, f],
            {
              rule: named,
              first: show(problem.gives[0]),
              second: show(problem.gives[1]),
            },
          )
        : rich("<0>{rule}</0> gives <1>{formula}</1> from there, not this.", [r, f], {
            rule: named,
            formula: show(problem.gives[0]),
          });
    case "shape":
      return (
        <>
          {problem.cites.length
            ? rich("<0>{rule}</0> doesn’t lead here from {lines}.", [r], {
                rule: named,
                lines: writeCites(problem.cites),
              })
            : rich("<0>{rule}</0> doesn’t lead here.", [r], { rule: named })}{" "}
          {RULE_WORDS[problem.rule].how}
        </>
      );
    case "name-open":
      return rich(
        "<0>{name}</0> has to stand for anything here, but line {line} says something about it. Use a name that no premise or open assumption has.",
        [f],
        { name: problem.name, line: problem.line },
      );
    case "name-left":
      return rich(
        "<0>{name}</0> has to stand for anything here, so it can’t be left on line {line}.",
        [f],
        { name: problem.name, line: problem.line },
      );
  }
}

/** A hint in two steps: where to go, and how. The second is null when there is no more to say. */
export function hintWords(
  hint: Hint,
  book: RuleBook,
): { first: ReactNode; then: ReactNode } {
  switch (hint.is) {
    case "done":
      return { first: t("The proof is done."), then: null };
    case "unreadable":
      return {
        first: t("Write the premises and the conclusion first."),
        then: null,
      };
    case "none":
      return {
        first: t(
          "There is no hint for this place. Look at your last assumption: it may lead nowhere.",
        ),
        then: null,
      };
    case "impossible":
      return {
        first:
          hint.assumption !== undefined
            ? t(
                "The assumption on line {line} leads nowhere. Remove it, and go on from the line before.",
                { line: hint.assumption },
              )
            : hint.line !== undefined
              ? t(
                  "Line {line} can’t be proved from what is above it: all of that can be true while this line is false.",
                  { line: hint.line },
                )
              : t(
                  "There is no proof: the premises can all be true while the conclusion is false.",
                ),
        then: null,
      };
    case "reason":
      return {
        first: t(
          "Line {line} does follow from the lines above it. Which rule takes you there?",
          { line: hint.line },
        ),
        then: hint.cites.length
          ? rich("Use <0>{rule}</0> with {lines}.", [r], {
              rule: ruleName(hint.rule, book),
              lines: writeCites(hint.cites),
            })
          : rich("Use <0>{rule}</0>.", [r], { rule: ruleName(hint.rule, book) }),
      };
    case "step": {
      const { aims, goal, step } = hint;
      const last = aims.at(-1);
      return {
        first: last ? (
          rich(
            "To get <0>{for}</0> with <1>{rule}</1>, work toward <0>{goal}</0>.",
            [f, r],
            {
              for: show(last.for),
              rule: ruleName(last.by, book),
              goal: show(last.goal),
            },
          )
        ) : (
          <>
            {rich("You are working toward <0>{goal}</0>.", [f], { goal: show(goal) })}{" "}
            {step.do === "assume"
              ? t("Start a subproof for it.")
              : t("One step brings you closer.")}
          </>
        ),
        then: (
          <>
            {step.ends > 0 && <>{t("End the subproof.")} </>}
            {step.do === "assume"
              ? rich("Assume <0>{formula}</0>.", [f], { formula: show(step.formula) })
              : step.cites.length
                ? rich(
                    "Write <0>{formula}</0>, with <1>{rule}</1> from {lines}.",
                    [f, r],
                    {
                      formula: show(step.formula),
                      rule: ruleName(step.rule, book),
                      lines: writeCites(step.cites),
                    },
                  )
                : rich("Write <0>{formula}</0>, with <1>{rule}</1>.", [f, r], {
                    formula: show(step.formula),
                    rule: ruleName(step.rule, book),
                  })}
          </>
        ),
      };
    }
  }
}

export interface Verdict {
  good: boolean;
  /** A few words, such as "Not valid". */
  short: string;
  title: string;
  why: string;
}

/** What a table shows, in words. Rows count from 1. */
export function findingWords(found: Finding): Verdict {
  const rows = (own: number[]) => listed(own.slice(0, 8).map((i) => `${i + 1}`));
  switch (found.is) {
    case "valid":
      return {
        good: true,
        short: t("Valid"),
        title: t("This argument is valid"),
        why: found.empty
          ? t(
              "The premises are never true together, so there is no row where they are true and the conclusion is false.",
            )
          : t("In every row where all premises are true, the conclusion is true too."),
      };
    case "invalid":
      return {
        good: false,
        short: t("Not valid"),
        title:
          found.rows.length === 1
            ? t("Row {row} is a counterexample", { row: found.rows[0] + 1 })
            : t("{count} rows are counterexamples", { count: found.rows.length }),
        why:
          found.rows.length === 1
            ? t("All premises are true there, and the conclusion is false.")
            : found.rows.length > 8
              ? t(
                  "In rows such as {rows} all premises are true, and the conclusion is false.",
                  { rows: rows(found.rows.slice(0, 4)) },
                )
              : t(
                  "In rows {rows} all premises are true, and the conclusion is false.",
                  {
                    rows: rows(found.rows),
                  },
                ),
      };
    case "always":
      return {
        good: true,
        short: t("Tautology"),
        title: t("This formula is a tautology"),
        why: t("It is true in every row."),
      };
    case "never":
      return {
        good: false,
        short: t("Contradiction"),
        title: t("This formula is a contradiction"),
        why: t("It is false in every row."),
      };
    case "sometimes":
      return {
        good: true,
        short: t("Contingent"),
        title: t("This formula is contingent"),
        why: t("It is true in {yes} of {count} rows.", {
          yes: found.true.length,
          count: found.true.length + found.false.length,
        }),
      };
    case "same":
      return {
        good: true,
        short: t("Equivalent"),
        title: t("These formulas are equivalent"),
        why: t("They have the same value in every row."),
      };
    case "different":
      return {
        good: false,
        short: t("Not equivalent"),
        title: t("These formulas aren’t equivalent"),
        why:
          found.rows.length === 1
            ? t("They differ in row {row}.", { row: found.rows[0] + 1 })
            : found.rows.length > 8
              ? t("They differ in {count} rows.", { count: found.rows.length })
              : t("They differ in rows {rows}.", { rows: rows(found.rows) }),
      };
  }
}

/** What to look at again after a wrong value: how the sign works, not what the value is. */
export function signWords(formula: Written): string {
  switch (formula.is) {
    case "not":
      return t(
        "“Not” turns a value around: true becomes false, and false becomes true.",
      );
    case "and":
      return t("An “and” is true only when both sides are true.");
    case "or":
      return t("An “or” is false only when both sides are false.");
    case "if":
      return t(
        "An “if … then” is false only when the first side is true and the second is false.",
      );
    case "iff":
      return t("An “if and only if” is true when both sides have the same value.");
    default:
      return t("Copy the value from the column of the letter.");
  }
}

/** The value of each letter in a row by what it stands for, for rows someone can read out. */
export function rowWords(
  letters: Readonly<Record<string, string>>,
  row: Readonly<Record<string, boolean>>,
): { holds: string[]; fails: string[] } | null {
  const said = Object.keys(row).filter((letter) => letters[letter]?.trim());
  if (!said.length) return null;
  const words = (own: boolean) =>
    said
      .filter((letter) => row[letter] === own)
      .map((letter) =>
        t("“{text}”", { text: letters[letter].trim().replace(/[.!]$/, "") }),
      );
  return { holds: words(true), fails: words(false) };
}
