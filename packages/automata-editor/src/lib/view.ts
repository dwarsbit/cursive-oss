import { t } from "@scholarkit/i18n";
import type { Doc } from "@scholarkit/automata";

/** What the page shows of a document: the drawing or the parser first, then the others. */
export type View = "main" | "table" | "convert";

/** The views a document has, for the switch in the header; without a choice there is none. */
export function viewsOf(doc: Doc): Array<{ id: View; label: string }> {
  switch (doc.kind) {
    case "fa":
    case "pda":
      return [
        { id: "main", label: t("Diagram") },
        { id: "table", label: t("Table") },
        { id: "convert", label: t("Convert") },
      ];
    case "tm":
      return [
        { id: "main", label: t("Diagram") },
        { id: "table", label: t("Table") },
      ];
    case "grammar":
      return [
        { id: "main", label: t("Parse") },
        { id: "convert", label: t("Convert") },
      ];
    default:
      return [];
  }
}

const FILLS = "automata.fills";

/** Whether automata are drawn over the whole window, as it was left the last time. */
export function readFills(): boolean {
  try {
    return localStorage.getItem(FILLS) === "1";
  } catch {
    return false;
  }
}

export function keepFills(fills: boolean) {
  try {
    if (fills) localStorage.setItem(FILLS, "1");
    else localStorage.removeItem(FILLS);
  } catch {
    // Storage is off in this browser: the next document opens as a page again.
  }
}
