import { t } from "@scholarkit/i18n";
import {
  emptyProof,
  emptyTable,
  type Doc,
  type Line,
  type ProofDoc,
  type TableDoc,
} from "@scholarkit/logic";

export interface Example {
  id: string;
  name: string;
  kind: Doc["kind"];
  make: () => Doc;
}

const table = (
  id: string,
  name: string,
  own: Partial<TableDoc> & { conclusion: string },
): Example => ({
  id,
  name,
  kind: "table",
  make: () => ({ ...emptyTable(name), ...own }),
});

/** Lines as "depth formula ; rule ; lines". */
const lines = (text: string): Line[] =>
  text
    .trim()
    .split("\n")
    .map((own) => {
      const [formula, rule = "", cites = ""] = own
        .split(";")
        .map((part) => part.trim());
      return {
        depth: Number(formula[0]),
        text: formula.slice(1).trim(),
        rule,
        cites,
      };
    });
const proof = (
  id: string,
  name: string,
  own: Partial<ProofDoc> & { conclusion: string },
): Example => ({
  id,
  name,
  kind: "proof",
  make: () => ({ ...emptyProof(name), ...own }),
});

export const EXAMPLES: Example[] = [
  table("late-train", t("Late train"), {
    premises: ["P → (Q ∨ R)", "¬Q"],
    conclusion: "R",
    letters: {
      P: t("The train is late"),
      Q: t("The bus runs"),
      R: t("We take a taxi"),
    },
  }),
  proof("chain", t("Chain with a mistake"), {
    premises: ["P → Q", "R → ¬Q"],
    conclusion: "P → ¬R",
    lines: lines(`
      1 P ; AS
      1 Q ; ifE ; 1, 3
      2 R ; AS
      2 ¬Q ; ifE ; 2, 5
      2 ⊥ ; notE ; 2, 4
      1 ¬R ; notI ; 5–7
      0 P → ¬R ; ifI ; 3–8
    `),
  }),
  table("de-morgan", t("De Morgan’s law"), {
    mode: "compare",
    premises: ["¬(P ∧ Q)"],
    conclusion: "¬P ∨ ¬Q",
  }),
  proof("admired", t("Someone everyone admires"), {
    premises: ["∃y ∀x A(x, y)"],
    conclusion: "∀x ∃y A(x, y)",
    lines: lines(`
      1 ∀x A(x, b) ; AS
      1 A(a, b) ; allE ; 2
      1 ∃y A(a, y) ; someI ; 3
      1 ∀x ∃y A(x, y) ; allI ; 4
      0 ∀x ∃y A(x, y) ; someE ; 1, 2–5
    `),
  }),
  table("fill-in", t("A table to fill in"), {
    mode: "formula",
    conclusion: "(P → Q) ↔ (¬Q → ¬P)",
    practice: { answers: {}, marks: true, between: true },
  }),
  proof("admires-back", t("Everyone admires someone"), {
    premises: ["∀x ∃y A(x, y)"],
    conclusion: "∃y ∀x A(x, y)",
    lines: lines(`0 `),
  }),
  table("tautology", t("Peirce’s law"), {
    mode: "formula",
    conclusion: "((P → Q) → P) → P",
  }),
  proof("finish", t("A proof to finish"), {
    premises: ["P ∨ Q", "¬P"],
    conclusion: "Q",
    lines: lines(`0 `),
  }),
];
