import { useFormula, type FormulaHost } from "@scholarkit/formula-sheet/host";

type Formula = ReturnType<typeof useFormula>;

/** What can be done with an equation. Null while Formula is hidden: vite.config.ts says when. */
export const useFormulaHere: (host: FormulaHost) => Formula | null = __FORMULA__
  ? useFormula
  : () => null;
