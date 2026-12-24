import { t } from "@scholarkit/i18n";
import {
  formulaOf,
  premisesOf,
  proofPicture,
  proofTex,
  PROOF_PREAMBLE,
  tablePicture,
  tableTex,
  toSvg,
  treePicture,
  treeTex,
  TREE_PREAMBLE,
  worldPicture,
  type Doc,
  type Face,
  type Picture,
  type World,
} from "@scholarkit/logic";
import { useCounterexample } from "./search";
import { isFirstOrder } from "./views";

/** One thing a document can leave as. */
export interface Export {
  /** The same in every language. */
  id: "table" | "lines" | "tree" | "world";
  name: string;
  /** In the fonts of the page, or in the ones every PDF reader has. */
  picture: (face: Face) => Picture | null;
  latex?: { code: string; preamble?: string };
}

/** A picture with its fonts inside. */
export async function svgOf(own: Export, paper?: string, scale = 1): Promise<string> {
  const { css } = await import("./picture-fonts");
  const picture = own.picture("katex");
  if (!picture) throw new Error("No picture");
  return toSvg(picture, { css, paper, scale });
}

/** What a document can leave as, with the counterexample to a proof once one is found. */
export function useExports(doc: Doc): Export[] {
  const found = useCounterexample(
    doc.kind === "proof" && isFirstOrder(doc) && !doc.world
      ? {
          premises: doc.premises.filter((text) => text.trim()),
          conclusion: doc.conclusion,
        }
      : null,
  );
  return exportsOf(
    doc,
    doc.kind === "proof" ? (doc.world ?? found?.world ?? null) : null,
  );
}

export function exportsOf(doc: Doc, world: World | null): Export[] {
  if (doc.kind === "table") {
    const code = tableTex(doc);
    return code === null
      ? []
      : [
          {
            id: "table" as const,
            name: t("Truth table"),
            picture: (face) => tablePicture(doc, face),
            latex: { code },
          },
        ];
  }
  const written =
    premisesOf(doc).length > 0 || doc.lines.some(({ text }) => text.trim());
  const tree = treeTex(doc);
  return [
    ...(written
      ? [
          {
            id: "lines" as const,
            name: t("Lines"),
            picture: (face: Face) => proofPicture(doc, face),
            latex: { code: proofTex(doc), preamble: PROOF_PREAMBLE },
          },
        ]
      : []),
    ...(tree !== null
      ? [
          {
            id: "tree" as const,
            name: t("Tree"),
            picture: (face: Face) => treePicture(doc, face),
            latex: { code: tree, preamble: TREE_PREAMBLE },
          },
        ]
      : []),
    ...(world && formulaOf(doc.conclusion)
      ? [
          {
            id: "world" as const,
            name: t("Counterexample"),
            picture: (face: Face) => worldPicture(world, [], face),
          },
        ]
      : []),
  ];
}
