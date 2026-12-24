import {
  key,
  sentences,
  show,
  within,
  type Connective,
  type Formula,
} from "./formula.js";
import { formulaTexts, type TableDoc } from "./model.js";
import { formulaOf } from "./formula.js";
import { find, tableOf } from "./truth.js";

type Roll = (below: number) => number;

/**
 * Formulas for a new table to fill in, with the connectives, the letters and about the length of
 * the ones there are. `roll` gives a number from 0 up to what it is given.
 */
export function exercise(
  doc: TableDoc,
  roll: Roll,
): Pick<TableDoc, "premises" | "conclusion"> {
  const formulas = formulaTexts(doc).flatMap((text) => formulaOf(text) ?? []);
  const parts = formulas.flatMap(within);
  const used = [
    ...new Set(
      parts.flatMap(({ is }) =>
        is === "and" || is === "or" || is === "if" || is === "iff" ? [is] : [],
      ),
    ),
  ];
  const connectives: Connective[] = used.length ? used : ["and", "or", "if"];
  const negation = !formulas.length || parts.some(({ is }) => is === "not");
  const own = sentences(formulas);
  const letters = own.length > 1 && own.length < 5 ? own : ["P", "Q"];
  const signs = Math.min(
    4,
    Math.max(2, Math.round(parts.length / (formulas.length || 1) / 2)),
  );

  const make = (left: number): Formula => {
    if (left <= 0)
      return { is: "atom", name: letters[roll(letters.length)], terms: [] };
    if (negation && roll(3) === 0) return { is: "not", of: make(left - 1) };
    const first = roll(left);
    return {
      is: connectives[roll(connectives.length)],
      left: make(first),
      right: make(left - 1 - first),
    };
  };
  // Nothing to learn from P ∧ P, or ¬¬¬P.
  const good = (formula: Formula) =>
    within(formula).every(
      (part) =>
        !(
          "left" in part &&
          part.is !== "equal" &&
          key(part.left) === key(part.right)
        ) && !(part.is === "not" && part.of.is === "not"),
    );
  const count =
    doc.mode === "formula"
      ? 1
      : doc.mode === "compare"
        ? 2
        : Math.max(2, formulas.length);
  let last: Formula[] = [];
  for (let i = 0; i < 400; i++) {
    last = Array.from({ length: count }, (_, at) =>
      make(
        doc.mode === "argument" && at === count - 1 ? Math.max(0, signs - 2) : signs,
      ),
    );
    if (!last.every(good)) continue;
    if (new Set(last.map(key)).size < count) continue;
    if (sentences(last).length !== letters.length) continue;
    const found = find(doc.mode, tableOf(last));
    if (found.is === "valid" && found.empty) continue;
    // One in three is about something that never changes, so that it isn't always the same answer.
    if (doc.mode === "formula" && found.is !== "sometimes" && i % 3) continue;
    break;
  }
  const texts = last.map(show);
  return {
    premises: doc.mode === "formula" ? doc.premises : texts.slice(0, -1),
    conclusion: texts.at(-1)!,
  };
}
