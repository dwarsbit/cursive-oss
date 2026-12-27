import {
  serverThrough,
  useFormula,
  type FormulaHost,
} from "@scholarkit/formula-sheet/host";
import { isDesktop } from "@scholarkit/editor/lib/platform";
import { desktopTransport } from "@/lib/server";

type Formula = ReturnType<typeof useFormula>;

/** What can be done with an equation. Null while Formula is hidden: vite.config.ts says when. */
export const useFormulaHere: (host: FormulaHost) => Formula | null = __FORMULA__
  ? useFormula
  : () => null;

/** How Formula asks our server: the desktop app through its Rust side, which adds the token. */
export const formulaServer = (): FormulaHost["server"] =>
  __FORMULA__ && isDesktop
    ? serverThrough((path, question) =>
        desktopTransport("POST", path, { json: question }),
      )
    : {};
