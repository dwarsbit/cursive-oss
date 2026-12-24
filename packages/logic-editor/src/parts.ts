/**
 * Logic's screens in pieces, for an app that puts one inside its own: a question in Primer that is
 * answered with a proof or a table. The classes are those of styles.css, in an element with
 * `sk-app` and `sk-logic`. The proof's lines change through StoreContext. None needs Tailwind.
 */
export { FormulaField } from "./components/FormulaField";
export { Formula } from "./components/Math";
export { KEYS, ProofLines, useProofEditor } from "./components/ProofLines";
export { Note } from "./components/Sheet";
export { Signs } from "./components/Signs";
export { PracticeTable, type Spot } from "./components/TruthTable";
export { WorldView } from "./components/WorldView";
export { StoreContext } from "./lib/store";
export { isFirstOrder } from "./lib/views";
export { formulaProblem, problemWords, RULE_WORDS } from "./lib/words";
