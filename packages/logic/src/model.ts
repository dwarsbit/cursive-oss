import { readFormula, type Reading } from "./formula.js";
import type { World } from "./models.js";
import type { Mode } from "./truth.js";

/** The documents of Logic: kept in the browser, in a file, and whole in a link. */

/** How signs and values are written; the usual ones when left out. */
export interface Look {
  not?: "¬" | "~";
  and?: "∧" | "&";
  if?: "→" | "⊃";
  iff?: "↔" | "≡";
  /** True and false. */
  values?: "TF" | "10" | "⊤⊥";
  /** Values only under the main sign of a formula, not under each of its parts. */
  main?: true;
}

interface Base {
  id: string;
  name: string;
  premises: string[];
  conclusion: string;
  /** What the letters stand for, such as P: The train is late. */
  letters: Record<string, string>;
  look: Look;
}

export interface TableDoc extends Base {
  kind: "table";
  /**
   * An argument, one formula (the conclusion), or two to compare (the first premise and the
   * conclusion).
   */
  mode: Mode;
  practice?: Practice;
}

/** A table to fill in yourself. */
export interface Practice {
  /** By column and row, such as "P ∧ Q:0". */
  answers: Record<string, boolean>;
  /** Mistakes show as they are made. */
  marks: boolean;
  /** There are columns for the parts of a formula too. */
  between: boolean;
}

export const RULES = [
  "andI",
  "andE",
  "orI",
  "orE",
  "ifI",
  "ifE",
  "iffI",
  "iffE",
  "notI",
  "notE",
  "X",
  "IP",
  "R",
  "DS",
  "MT",
  "DNE",
  "LEM",
  "DeM",
  "allI",
  "allE",
  "someI",
  "someE",
  "equalI",
  "equalE",
  "CQ",
] as const;
export type RuleId = (typeof RULES)[number];

export interface RuleBook {
  /** Rules that can't be used. */
  off: RuleId[];
  /** Rules with a name of their own. */
  names: Partial<Record<RuleId, string>>;
}

export interface Line {
  /** How many subproofs it is in. */
  depth: number;
  text: string;
  /** A rule's id, "AS" for an assumption, or what was typed when that is no rule. */
  rule: string;
  /** The lines it follows from, such as "1, 3–5". */
  cites: string;
}

export interface ProofDoc extends Base {
  kind: "proof";
  /** The lines after the premises, which have the first numbers. */
  lines: Line[];
  view: "lines" | "tree";
  rules: RuleBook;
  /** A counterexample someone is making or changing. */
  world?: World;
}

export type Doc = TableDoc | ProofDoc;

export const newId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const emptyTable = (name: string, mode: Mode = "argument"): TableDoc => ({
  kind: "table",
  id: newId(),
  name,
  mode,
  premises: [""],
  conclusion: "",
  letters: {},
  look: {},
});

export const emptyProof = (name: string): ProofDoc => ({
  kind: "proof",
  id: newId(),
  name,
  premises: [""],
  conclusion: "",
  letters: {},
  look: {},
  lines: [],
  view: "lines",
  rules: { off: [], names: {} },
});

/** The formulas of a table, in the order of its columns. */
export const formulaTexts = (doc: TableDoc): string[] =>
  doc.mode === "formula"
    ? [doc.conclusion]
    : doc.mode === "compare"
      ? [doc.premises[0] ?? "", doc.conclusion]
      : [...doc.premises.filter((text) => text.trim()), doc.conclusion];

/** The formulas of a table with their signs in order; null when one can't be read. */
export function readTable(doc: TableDoc): Reading[] | null {
  const texts = formulaTexts(doc);
  try {
    return texts.length ? texts.map(readFormula) : null;
  } catch {
    return null;
  }
}

/** A text with the signs of a look. */
export const dressed = (text: string, look: Look): string =>
  text.replace(/[¬∧→↔]/g, (sign) =>
    sign === "¬"
      ? (look.not ?? sign)
      : sign === "∧"
        ? (look.and ?? sign)
        : sign === "→"
          ? (look.if ?? sign)
          : (look.iff ?? sign),
  );

/** True or false as a table writes it. */
export const written = (value: boolean, look: Look): string =>
  (look.values ?? "TF")[value ? 0 : 1];
