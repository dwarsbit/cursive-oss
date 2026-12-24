import {
  emptyProof,
  emptyTable,
  RULE,
  RULES,
  type Doc,
  type ProofDoc,
  type RuleBook,
  type TableDoc,
} from "@scholarkit/logic";
import { t } from "@scholarkit/i18n";

const lastOf = <K extends Doc["kind"]>(docs: readonly Doc[], kind: K) =>
  docs.findLast((doc): doc is Extract<Doc, { kind: K }> => doc.kind === kind);

/** A new document, with the signs and rules of the one before. */
export const newTable = (docs: readonly Doc[]): TableDoc => ({
  ...emptyTable(t("Truth table")),
  look: (lastOf(docs, "table") ?? docs.at(-1))?.look ?? {},
});
export function newProof(docs: readonly Doc[]): ProofDoc {
  const before = lastOf(docs, "proof");
  const doc = emptyProof(t("Proof"));
  return {
    ...doc,
    look: (before ?? docs.at(-1))?.look ?? {},
    rules: before?.rules ?? doc.rules,
    lines: [{ depth: 0, text: "", rule: "", cites: "" }],
  };
}

export interface RuleSet {
  id: string;
  name: string;
  note: string;
  book: RuleBook;
}

const derived = RULES.filter((id) => RULE[id].derived);

/** Sets of rules to start from: textbooks differ in which they have, and in their names. */
export const RULE_SETS: RuleSet[] = [
  {
    id: "calgary",
    name: "forall x: Calgary",
    note: t("All rules, with short names such as ∧I and MT"),
    book: { off: [], names: {} },
  },
  {
    id: "basic",
    name: t("Basic rules only"),
    note: t("The same names, without shortcuts such as MT and DeM"),
    book: { off: derived, names: {} },
  },
  {
    id: "intro-elim",
    name: t("Intro and Elim"),
    note: t("Names such as ∧ Intro and → Elim, and ¬ Elim takes away ¬¬"),
    book: {
      off: [...derived.filter((id) => id !== "DNE"), "IP"],
      names: {
        andI: "∧ Intro",
        andE: "∧ Elim",
        orI: "∨ Intro",
        orE: "∨ Elim",
        ifI: "→ Intro",
        ifE: "→ Elim",
        iffI: "↔ Intro",
        iffE: "↔ Elim",
        notI: "¬ Intro",
        notE: "⊥ Intro",
        X: "⊥ Elim",
        DNE: "¬ Elim",
        R: "Reit",
        allI: "∀ Intro",
        allE: "∀ Elim",
        someI: "∃ Intro",
        someE: "∃ Elim",
        equalI: "= Intro",
        equalE: "= Elim",
      },
    },
  },
];

const text = ({ off, names }: RuleBook) =>
  JSON.stringify([
    [...off].sort(),
    Object.entries(names)
      .filter(([, name]) => name)
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  ]);

/** The set a proof's rules are, unless someone changed them. */
export const ruleSetOf = (book: RuleBook): RuleSet | undefined =>
  RULE_SETS.find((own) => text(own.book) === text(book));
