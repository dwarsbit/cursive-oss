import { t } from "@scholarkit/i18n";
import {
  automatonTikz,
  expressionTex,
  grammarTex,
  linesPicture,
  lSystemPicture,
  lSystemTikz,
  pictureOf,
  readGrammar,
  rulesPicture,
  TIKZ_PREAMBLE,
  treePicture,
  treeTikz,
  writeJflap,
  writeJflapExpression,
  writeJflapGrammar,
  writeJflapLSystem,
  type Doc,
  type Picture,
} from "@scholarkit/automata";
import { planOf } from "./conversion";
import { treeOf } from "./parsing";

export interface Latex {
  /** The same in every language. */
  id: "drawing" | "expression" | "tree" | "rules";
  /** Said when there is more than one. */
  name: string;
  code: string;
  preamble: string;
  /** What the code draws, or the same rules or expression in letters. */
  picture: Picture;
  /** The code asks for this file, which is the picture as a PDF. */
  file?: string;
}

/** What a document can leave as. */
export interface Exports {
  picture?: Picture;
  latex: Latex[];
  jflap?: string;
}

export function exportsOf(doc: Doc): Exports {
  const made = doc.kind === "conversion" ? planOf(doc).result : doc;
  if (typeof made === "string") {
    const picture = linesPicture([made]);
    return {
      picture,
      latex: [
        {
          id: "expression" as const,
          name: t("Expression"),
          code: expressionTex(made),
          preamble: "\\usepackage{amsmath}",
          picture,
        },
      ],
      jflap: writeJflapExpression(made),
    };
  }
  if (made.kind === "lsystem") {
    const picture = lSystemPicture(made);
    if (!picture) return { latex: [] };
    const code = lSystemTikz(made);
    // A name LaTeX takes as it is.
    const file = `${made.name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "drawing"}.pdf`;
    return {
      picture,
      latex: [
        code === null
          ? {
              id: "drawing" as const,
              name: t("Drawing"),
              code: `\\includegraphics[width=8cm]{${file}}`,
              preamble: "\\usepackage{graphicx}",
              file,
              picture,
            }
          : {
              id: "drawing" as const,
              name: t("Drawing"),
              code,
              preamble: "\\usepackage{tikz}",
              picture,
            },
      ],
      jflap: writeJflapLSystem(made) ?? undefined,
    };
  }
  if (made.kind === "grammar") {
    const grammar = readGrammar(made.text, made.split);
    if (!grammar.rules.length) return { latex: [] };
    const tree = treeOf(made);
    const drawn = tree && treePicture(tree.nodes, tree.roots);
    const written = rulesPicture(grammar);
    return {
      picture: drawn ?? written,
      latex: [
        ...(tree && drawn
          ? [
              {
                id: "tree" as const,
                name: t("Parse tree"),
                code: treeTikz(tree.nodes, tree.roots),
                preamble: "\\usepackage{tikz}",
                picture: drawn,
              },
            ]
          : []),
        {
          id: "rules" as const,
          name: t("Rules"),
          code: grammarTex(grammar),
          preamble: "\\usepackage{amsmath}",
          picture: written,
        },
      ],
      jflap: writeJflapGrammar(grammar) ?? undefined,
    };
  }
  const picture = pictureOf(made);
  return {
    picture,
    latex: [
      {
        id: "drawing" as const,
        name: t("Drawing"),
        code: automatonTikz(made),
        preamble: TIKZ_PREAMBLE,
        picture,
      },
    ],
    jflap: writeJflap(made),
  };
}
