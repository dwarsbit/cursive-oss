import {
  fromFile,
  isAutomaton,
  newId,
  partOf,
  readDoc,
  toPictureFile,
  type Doc,
} from "@scholarkit/automata";
import {
  DocView,
  exportsOf,
  newDoc,
  openJflap,
  StartExamples,
  StartExpression,
  StartFile,
  StartKinds,
  StoreContext,
  viewsOf,
  type Kind,
  type View,
} from "@scholarkit/automata-editor";
import "@scholarkit/automata-editor/styles.css";
import { t } from "@scholarkit/i18n";
import { useMemo } from "react";
import { kitOf, type Part, type Titles } from "./kit";

const TITLES: Record<Doc["kind"], Titles> = {
  fa: { made: t("New automaton"), edited: t("Edit automaton") },
  pda: { made: t("New automaton"), edited: t("Edit automaton") },
  tm: { made: t("New Turing machine"), edited: t("Edit Turing machine") },
  grammar: { made: t("New grammar"), edited: t("Edit grammar") },
  lsystem: { made: t("New L-system"), edited: t("Edit L-system") },
  conversion: { made: t("New conversion"), edited: t("Edit conversion") },
};

function partsOf(doc: Doc): Part[] {
  // An automaton without a state is an empty picture.
  if (isAutomaton(doc) && !doc.states.length) return [];
  return exportsOf(doc).latex.map(({ id, name, picture }) => ({
    id,
    name,
    file: async () => toPictureFile(picture, doc, id),
  }));
}

/** Automata's screens in Cursive's dialog. */
export const kit = kitOf<Doc>({
  className: "sk-automata",
  ending: ".automata.svg",
  read: readDoc,
  open: (svg) => {
    const doc = fromFile(svg);
    return doc && { doc: { ...doc, id: newId() }, part: partOf(svg) };
  },
  make: (kind) => newDoc(kind as Kind),
  drop: openJflap,
  titles: ({ kind }) => TITLES[kind],
  isStep: ({ kind }) => kind === "conversion",
  undoInFields: false,
  Store: ({ store, children }) => <StoreContext value={store}>{children}</StoreContext>,
  Start: () => (
    <main className="start">
      <div>
        <h1>{t("Automata, grammars and L-systems")}</h1>
        <StartKinds />
        <StartExpression />
        <StartExamples />
        <StartFile />
      </div>
    </main>
  ),
  views: (doc, chosen) => {
    const all = viewsOf(doc).map(({ id, label }) => ({ id, name: label }));
    return { all, now: all.some(({ id }) => id === chosen) ? chosen! : "main" };
  },
  Screen: ({ doc, view }) => <DocView doc={doc} view={view as View} />,
  useParts: (doc) => useMemo(() => partsOf(doc), [doc]),
  partsOf,
});
