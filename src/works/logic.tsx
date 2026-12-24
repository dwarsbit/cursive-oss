import { t } from "@scholarkit/i18n";
import {
  fromFile,
  newId,
  partOf,
  readDoc,
  toPictureFile,
  type Doc,
} from "@scholarkit/logic";
import {
  DocView,
  exportsOf,
  newDoc,
  openLogic,
  StartExamples,
  StartFile,
  StartKinds,
  StoreContext,
  svgOf,
  useExports,
  useStore,
  viewOf,
  viewsOf,
  type Export,
  type Kind,
  type View,
} from "@scholarkit/logic-editor";
import "@scholarkit/logic-editor/styles.css";
import { useState } from "react";
import { kitOf, type Part, type Titles } from "./kit";

const TITLES: Record<Doc["kind"], Titles> = {
  table: { made: t("New truth table"), edited: t("Edit truth table") },
  proof: { made: t("New proof"), edited: t("Edit proof") },
};

function Screen({
  doc,
  view,
  onView,
}: {
  doc: Doc;
  view: string;
  onView: (view: string) => void;
}) {
  const { replace } = useStore();
  const [settings, setSettings] = useState(false);
  return (
    <DocView
      doc={doc}
      view={view as View}
      onView={(next) => {
        onView(next);
        // A proof opens again the way it was looked at last.
        if (doc.kind === "proof" && (next === "lines" || next === "tree"))
          replace({ ...doc, view: next });
      }}
      settings={settings}
      onSettings={setSettings}
    />
  );
}

const partsOf = (doc: Doc, all: Export[]): Part[] =>
  all.map((own) => ({
    id: own.id,
    name: own.name,
    // On white, as Automata's: it shows on a dark page elsewhere too.
    file: async () => toPictureFile(await svgOf(own, "#ffffff"), doc, own.id),
  }));

/** Logic's screens in Cursive's dialog. */
export const kit = kitOf<Doc>({
  className: "sk-logic",
  ending: ".logic.svg",
  read: readDoc,
  open: (svg) => {
    const doc = fromFile(svg);
    return doc && { doc: { ...doc, id: newId() }, part: partOf(svg) };
  },
  make: (kind) => newDoc(kind as Kind),
  drop: openLogic,
  titles: ({ kind }) => TITLES[kind],
  isStep: () => false,
  undoInFields: true,
  Store: ({ store, children }) => <StoreContext value={store}>{children}</StoreContext>,
  Start: () => (
    <main className="start">
      <div>
        <h1>{t("Truth tables and proofs")}</h1>
        <StartKinds />
        <StartExamples />
        <StartFile />
      </div>
    </main>
  ),
  views: (doc, chosen) => ({
    all: viewsOf(doc).map(({ view, name }) => ({ id: view, name })),
    now: viewOf(doc, (chosen as View | null) ?? undefined),
  }),
  Screen,
  useParts: (doc) => partsOf(doc, useExports(doc)),
  partsOf: (doc) => partsOf(doc, exportsOf(doc, null)),
});
