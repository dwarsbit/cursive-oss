import { t } from "@scholarkit/i18n";
import {
  formulaOf,
  isPropositional,
  premisesOf,
  type Doc,
  type ProofDoc,
} from "@scholarkit/logic";

/** The ways to look at a document. The last of a proof depends on what its formulas are. */
export type View = "table" | "practice" | "lines" | "tree" | "world";

/** Whether an argument needs more than letters: then a truth table can't settle it. */
export const isFirstOrder = (doc: Pick<ProofDoc, "premises" | "conclusion">) =>
  [...doc.premises, doc.conclusion].some((text) => {
    const formula = formulaOf(text);
    return formula ? !isPropositional(formula) : /[∀∃=]/.test(text);
  });

export function viewsOf(doc: Doc): Array<{ view: View; name: string }> {
  if (doc.kind === "table")
    return [
      { view: "table", name: t("Truth table") },
      { view: "practice", name: t("Fill in yourself") },
    ];
  return [
    { view: "lines", name: t("Lines") },
    { view: "tree", name: t("Tree") },
    isFirstOrder(doc)
      ? { view: "world", name: t("Counterexample") }
      : { view: "table", name: t("Truth table") },
  ];
}

/** What shows first: a table someone started to fill in opens to go on with. */
export const firstView = (doc: Doc): View =>
  doc.kind === "table" ? (doc.practice ? "practice" : "table") : doc.view;

/** What shows of a document: the chosen view, unless its formulas took that one away. */
export function viewOf(doc: Doc, chosen: View | undefined): View {
  if (!chosen) return firstView(doc);
  const all = viewsOf(doc).map(({ view }) => view);
  if (all.includes(chosen)) return chosen;
  return chosen === "table" || chosen === "world" ? all.at(-1)! : firstView(doc);
}

/** The argument of a proof, as something to look for a counterexample to. */
export function argumentOf(doc: Pick<ProofDoc, "premises" | "conclusion">) {
  const conclusion = formulaOf(doc.conclusion);
  const premises = premisesOf(doc).map((text) => ({ text, formula: formulaOf(text) }));
  if (!conclusion || premises.some(({ formula }) => !formula)) return null;
  return {
    premises: premises.map(({ text, formula }) => ({ text, formula: formula! })),
    conclusion: { text: doc.conclusion, formula: conclusion },
  };
}
