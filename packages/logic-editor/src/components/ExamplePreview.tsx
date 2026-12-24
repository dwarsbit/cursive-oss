import { t } from "@scholarkit/i18n";
import {
  check,
  premisesOf,
  proofPicture,
  tablePicture,
  type Doc,
} from "@scholarkit/logic";
import { Fragment } from "react";
import { Drawing } from "./Drawing";
import { Formula } from "./Math";

/** The room for the picture in the card, and the size of its formulas when they fit. */
const ROOM = { width: 328, height: 268 };
/** What a proof leaves for its argument. */
const ARGUMENT = 44;
const SCALE = 0.9;

/** An example at a glance: its table, or the lines of its proof under what it proves. */
export function ExamplePreview({ doc }: { doc: Doc }) {
  const picture =
    doc.kind === "table"
      ? // What someone fills in stays open here too.
        tablePicture(doc, "katex", { blank: !!doc.practice })
      : proofPicture(doc, "katex", {
          wrong: check(doc).verdicts.flatMap(({ is }, i) => (is === "bad" ? [i] : [])),
        });
  if (!picture) return null;
  const { width, height } = picture.box;
  const room = doc.kind === "proof" ? ROOM.height - ARGUMENT : ROOM.height;
  return (
    <div className="example-preview">
      {doc.kind === "proof" && (
        <p>
          {premisesOf(doc).map((text, i) => (
            <Fragment key={i}>
              {i > 0 && ", "}
              <Formula text={text} />
            </Fragment>
          ))}
          <span className="therefore">∴</span>
          <Formula text={doc.conclusion} />
        </p>
      )}
      <Drawing
        picture={picture}
        label={doc.kind === "table" ? t("Truth table") : t("Proof")}
        scale={Math.min(SCALE, ROOM.width / width, room / height)}
      />
    </div>
  );
}
