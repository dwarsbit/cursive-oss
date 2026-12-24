import { key, sentences, within, type Formula } from "./formula.js";

/** Which sentences are true, by letter. */
export type Row = Readonly<Record<string, boolean>>;

/** More letters than this make a table nobody reads: 256 rows. */
export const MOST_LETTERS = 8;

export function value(formula: Formula, row: Row): boolean {
  switch (formula.is) {
    case "bottom":
      return false;
    case "atom":
      return row[formula.name] ?? false;
    case "not":
      return !value(formula.of, row);
    case "and":
      return value(formula.left, row) && value(formula.right, row);
    case "or":
      return value(formula.left, row) || value(formula.right, row);
    case "if":
      return !value(formula.left, row) || value(formula.right, row);
    case "iff":
      return value(formula.left, row) === value(formula.right, row);
    default:
      throw new Error("A row says nothing about names and variables");
  }
}

/** Every row of a table, from all true to all false. */
export const rowsOf = (letters: readonly string[]): Row[] =>
  Array.from({ length: 2 ** letters.length }, (_, row) =>
    Object.fromEntries(
      letters.map((letter, i) => [letter, !((row >> (letters.length - 1 - i)) & 1)]),
    ),
  );

export type Mode = "argument" | "formula" | "compare";

export interface Table {
  letters: string[];
  rows: Row[];
  formulas: Formula[];
}

export function tableOf(formulas: readonly Formula[]): Table {
  const letters = sentences(formulas);
  return { letters, rows: rowsOf(letters), formulas: [...formulas] };
}

export type Finding =
  | {
      is: "valid";
      /** No row has all premises true, so it says little. */ empty: boolean;
    }
  | { is: "invalid"; rows: number[] }
  | { is: "always" }
  | { is: "never" }
  | { is: "sometimes"; true: number[]; false: number[] }
  | { is: "same" }
  | { is: "different"; rows: number[] };

const indexes = <T>(all: readonly T[], test: (own: T) => boolean): number[] =>
  all.flatMap((own, i) => (test(own) ? [i] : []));

/** What a table shows. The last formula of an argument is its conclusion. */
export function find(mode: Mode, { rows, formulas }: Table): Finding {
  const last = formulas.at(-1)!;
  if (mode === "argument") {
    const premises = formulas.slice(0, -1);
    const holds = indexes(rows, (row) => premises.every((own) => value(own, row)));
    const against = holds.filter((i) => !value(last, rows[i]));
    return against.length
      ? { is: "invalid", rows: against }
      : { is: "valid", empty: !holds.length };
  }
  if (mode === "compare") {
    const apart = indexes(rows, (row) => value(formulas[0], row) !== value(last, row));
    return apart.length ? { is: "different", rows: apart } : { is: "same" };
  }
  const yes = indexes(rows, (row) => value(last, row));
  if (yes.length === rows.length) return { is: "always" };
  if (!yes.length) return { is: "never" };
  return {
    is: "sometimes",
    true: yes,
    false: indexes(rows, (row) => !value(last, row)),
  };
}

/** The columns to work a table out in: every part of the formulas, each once. */
export function steps(formulas: readonly Formula[], between: boolean): Formula[] {
  if (!between)
    return formulas.filter((own) => own.is !== "atom" || formulas.length === 1);
  const found = new Map<string, Formula>();
  for (const formula of formulas)
    for (const own of within(formula))
      if (own.is !== "atom" && own.is !== "bottom") found.set(key(own), own);
  return [...found.values()];
}

/**
 * A short premise that makes an argument valid: false in every counterexample, and true somewhere
 * the premises are, so that it doesn't contradict them.
 */
export function repair(table: Table): Formula | null {
  const { letters, rows, formulas } = table;
  const premises = formulas.slice(0, -1);
  const last = formulas.at(-1)!;
  const holds = rows.filter((row) => premises.every((own) => value(own, row)));
  const against = holds.filter((row) => !value(last, row));
  if (!against.length) return null;
  const plain = letters.flatMap((name): Formula[] => {
    const atom: Formula = { is: "atom", name, terms: [] };
    return [atom, { is: "not", of: atom }];
  });
  const pairs = plain.flatMap((left) =>
    plain.flatMap((right): Formula[] => [
      { is: "or", left, right },
      { is: "if", left, right },
    ]),
  );
  return (
    [...plain, ...pairs].find(
      (own) =>
        key(own) !== key(last) &&
        against.every((row) => !value(own, row)) &&
        holds.some((row) => value(own, row)),
    ) ?? null
  );
}
