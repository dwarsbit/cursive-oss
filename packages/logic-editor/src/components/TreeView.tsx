import { t } from "@scholarkit/i18n";
import { treeOf, treePicture, type Checked, type ProofDoc } from "@scholarkit/logic";
import { useMemo } from "react";
import { Drawing } from "./Drawing";

/** The size of the page's own formulas. */
const FULL = 1.3;

/** The proof as a tree: a second look at the same lines. */
export function TreeView({
  doc,
  checked,
  zoom,
}: {
  doc: ProofDoc;
  checked: Checked;
  zoom: number;
}) {
  const picture = useMemo(() => treePicture(doc, "katex"), [doc]);
  if (!picture)
    return (
      <p className="quiet">
        {treeOf(checked) === "large"
          ? t("This proof is too large to draw as a tree.")
          : t("Write a line of the proof first. The tree grows from it.")}
      </p>
    );
  return (
    <>
      <div className="tree-scroll">
        <Drawing
          picture={picture}
          label={t("The proof as a tree")}
          scale={FULL * zoom}
        />
      </div>
      <p className="quiet text-center">
        {checked.done
          ? t(
              "Above each line is what it follows from. An assumption in brackets is closed by the rule with the same number.",
            )
          : t(
              "The tree ends in the last line you wrote. It follows every change you make under Lines.",
            )}
      </p>
    </>
  );
}
