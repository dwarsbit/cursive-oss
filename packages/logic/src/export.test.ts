// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { exercise } from "./exercise.js";
import { formulaOf } from "./formula.js";
import { formulaTex, proofTex, tableTex, treeTex } from "./latex.js";
import { fromLink, toLink } from "./link.js";
import { emptyTable, readTable, type ProofDoc, type TableDoc } from "./model.js";
import {
  proofPicture,
  type Picture,
  tablePicture,
  toSvg,
  treePicture,
  worldPicture,
} from "./picture.js";
import { toPdf } from "./pdf.js";
import { readDoc } from "./read.js";
import { dice, proof } from "./testing.js";

const table: TableDoc = {
  ...emptyTable("Late train"),
  premises: ["P -> (Q | R)", "~Q"],
  conclusion: "R",
};
const chain: ProofDoc = proof(
  `| P  AS
   | Q  ifE 1, 3
   | | R  AS
   | | ¬Q  ifE 2, 5
   | | ⊥  notE 6, 4
   | ¬R  notI 5–7
   P → ¬R  ifI 3–8`,
  ["P → Q", "R → ¬Q"],
  "P → ¬R",
);

describe("LaTeX", () => {
  it("writes formulas", () => {
    expect(formulaTex("Ax P(x) -> Q1", {})).toBe("\\mbox{Ax P(x) -> Q1}");
    expect(formulaTex("∀x P(x) -> Q1", {})).toBe("\\forall x\\, P(x)\\to Q_{1}");
    expect(formulaTex("~(P & Q)", { not: "~", and: "&" })).toBe(
      "{\\sim} (P\\mathbin{\\&} Q)",
    );
  });

  it("writes a table with the main sign in bold", () => {
    const tex = tableTex(table)!;
    expect(tex).toContain(
      "\\begin{tabular}{ccc|c@{\\ }c@{\\ }c@{\\ }c@{\\ }c|c@{\\ }c|c}",
    );
    expect(tex).toContain("$P$ & $Q$ & $R$ & $P$ & $\\to$ & $(Q$ & $\\lor$ & $R)$");
    expect(tex.split("\n")).toHaveLength(11);
    expect(tableTex({ ...table, conclusion: "R ∧" })).toBeNull();
    expect(tableTex({ ...table, look: { values: "⊤⊥" } })).toContain(
      "{\\boldmath$\\bot$}",
    );
  });

  it("writes a proof with bars and as a tree", () => {
    expect(proofTex(chain)).toMatchInlineSnapshot(`
      "$\\begin{nd}
        \\hypo {1} {P\\to Q}
        \\hypo {2} {R\\to \\neg Q}
        \\open
          \\hypo {3} {P}
          \\have {4} {Q} \\by{$\\to$E}{1,3}
          \\open
            \\hypo {5} {R}
            \\have {6} {\\neg Q} \\by{$\\to$E}{2,5}
            \\have {7} {\\bot} \\by{$\\neg$E}{6,4}
          \\close
          \\have {8} {\\neg R} \\by{$\\neg$I}{5-7}
        \\close
        \\have {9} {P\\to \\neg R} \\by{$\\to$I}{3-8}
      \\end{nd}$"
    `);
    expect(treeTex(chain)).toMatchInlineSnapshot(`
      "\\begin{prooftree}
        \\AxiomC{$R\\to \\neg Q$}
        \\AxiomC{$[R]^{1}$}
        \\RightLabel{\\scriptsize $\\to$E}
        \\BinaryInfC{$\\neg Q$}
        \\AxiomC{$P\\to Q$}
        \\AxiomC{$[P]^{2}$}
        \\RightLabel{\\scriptsize $\\to$E}
        \\BinaryInfC{$Q$}
        \\RightLabel{\\scriptsize $\\neg$E}
        \\BinaryInfC{$\\bot$}
        \\RightLabel{\\scriptsize $\\neg$I$^{1}$}
        \\UnaryInfC{$\\neg R$}
        \\RightLabel{\\scriptsize $\\to$I$^{2}$}
        \\UnaryInfC{$P\\to \\neg R$}
      \\end{prooftree}"
    `);
  });

  it("keeps numbers that aren't there out of the package's way", () => {
    const tex = proofTex(proof("Q  magic 1, 9", ["P"], "Q"));
    expect(tex).toContain("\\by{magic 1, 9}{}");
  });
});

describe("pictures", () => {
  const texts = ({ marks }: Picture) =>
    marks.flatMap((mark) => (mark.is === "text" ? [mark.text] : []));
  const against = ({ marks }: Picture) =>
    marks.flatMap((mark) =>
      mark.is === "band" && mark.kind === "against" ? [mark.box] : [],
    );

  it("leave the values of a table to fill in open", () => {
    const [full, blank] = [
      tablePicture(table)!,
      tablePicture(table, "times", { blank: true })!,
    ];
    expect(blank.box).toEqual(full.box);
    expect(against(full)).not.toEqual([]);
    expect(against(blank)).toEqual([]);
    // The rows of the letters are still there: 3 letters in 8 rows.
    expect(texts(blank).filter((text) => /^[TF]$/.test(text))).toHaveLength(24);
  });

  it("mark the lines of a proof that are wrong", () => {
    expect(against(proofPicture(chain))).toEqual([]);
    expect(against(proofPicture(chain, "times", { wrong: [6] }))).toMatchObject([
      { y: 6 * 27, height: 27 },
    ]);
  });

  it("are SVG and PDF files", () => {
    const pictures = [
      tablePicture(table)!,
      proofPicture(chain),
      treePicture(chain)!,
      worldPicture(
        {
          size: 2,
          names: { a: 0 },
          holds: {
            "L/2": [
              [0, 1],
              [1, 0],
              [1, 1],
            ],
          },
        },
        [],
      ),
    ];
    for (const picture of pictures) {
      const svg = toSvg(picture, { paper: "#ffffff" });
      expect(svg).not.toContain("NaN");
      const parsed = new DOMParser().parseFromString(svg, "image/svg+xml");
      expect(parsed.querySelector("parsererror")).toBeNull();
      const pdf = new TextDecoder("latin1").decode(toPdf(picture));
      expect(pdf.startsWith("%PDF-1.4")).toBe(true);
      expect(pdf).not.toContain("NaN");
    }
  });
});

describe("links and files", () => {
  it("bring a document back", () => {
    for (const doc of [table, chain]) {
      const back = fromLink(toLink(doc))!;
      expect({ ...back, id: doc.id }).toEqual(doc);
    }
  });

  it("leave out what doesn't fit", () => {
    expect(fromLink("nonsense")).toBeNull();
    expect(readDoc({ kind: "else" })).toBeNull();
    const doc = readDoc({
      kind: "proof",
      premises: ["P", 3],
      lines: [{ depth: 9, text: "Q\n", rule: "ifE", cites: 1 }, "no"],
      rules: { off: ["DS", "nope"], names: { andI: "Conj", nope: "x" } },
      world: {
        size: 99,
        names: { a: 50, b: 1 },
        holds: { "L/2": [[0, 1], [0], [0, 77]] },
      },
    }) as ProofDoc;
    expect(doc.lines).toEqual([{ depth: 0, text: "Q ", rule: "ifE", cites: "" }]);
    expect(doc.rules).toEqual({ off: ["DS"], names: { andI: "Conj" } });
    expect(doc.world).toEqual({ size: 6, names: { b: 1 }, holds: { "L/2": [[0, 1]] } });
  });
});

describe("a new exercise", () => {
  it("has the letters and signs of the old one", () => {
    const roll = dice(5);
    for (const mode of ["argument", "formula", "compare"] as const)
      for (let i = 0; i < 40; i++) {
        const doc: TableDoc = {
          ...table,
          mode,
          premises: ["¬(P ∧ Q)"],
          conclusion: "¬P ∨ ¬Q",
        };
        const next = { ...doc, ...exercise(doc, roll) };
        expect(readTable(next)).not.toBeNull();
        expect(JSON.stringify(next.premises) + next.conclusion).not.toMatch(/→|↔|R/);
        expect(formulaOf(next.conclusion)).not.toBeNull();
      }
  });
});
