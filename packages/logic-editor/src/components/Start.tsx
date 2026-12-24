import { t } from "@scholarkit/i18n";
import type { Doc } from "@scholarkit/logic";
import { PreviewCard } from "@scholarkit/small-app";
import { FolderOpen } from "lucide-react";
import { EXAMPLES } from "../lib/examples";
import { newProof, newTable } from "../lib/new";
import { openFile } from "../lib/open-file";
import { useStore } from "../lib/store";
import { ExamplePreview } from "./ExamplePreview";
import { KindIcon } from "./KindIcon";

/** What someone can start with. */
export type Kind = Doc["kind"];

/** An empty document, with the signs and rules of the ones before. */
export const newDoc = (kind: Kind, before: readonly Doc[] = []): Doc =>
  kind === "table" ? newTable(before) : newProof(before);

/** A button for each kind of document. */
export function StartKinds() {
  const { add, useShelf } = useStore();
  const { docs } = useShelf();
  return (
    <div className="start-kinds">
      <button type="button" onClick={() => add(newDoc("table", docs))}>
        <KindIcon kind="table" />
        <b>{t("Truth table")}</b>
        <small>{t("For an argument, a formula or two to compare")}</small>
      </button>
      <button type="button" onClick={() => add(newDoc("proof", docs))}>
        <KindIcon kind="proof" />
        <b>{t("Proof")}</b>
        <small>{t("Natural deduction, in lines or as a tree")}</small>
      </button>
    </div>
  );
}

export function StartExamples() {
  const { add } = useStore();
  return (
    <>
      <h2>{t("Examples")}</h2>
      <div className="start-examples">
        {EXAMPLES.map(({ id, name, kind, make }) => (
          <PreviewCard
            key={id}
            className="sk-logic"
            preview={() => <ExamplePreview doc={make()} />}
          >
            <button type="button" onClick={() => add(make())}>
              <KindIcon kind={kind} />
              {name}
            </button>
          </PreviewCard>
        ))}
      </div>
    </>
  );
}

export function StartFile() {
  const { add } = useStore();
  return (
    <>
      <h2>{t("From a file")}</h2>
      <button type="button" className="button" onClick={() => void openFile(add)}>
        <FolderOpen aria-hidden />
        {t("Open a file…")}
      </button>
    </>
  );
}
