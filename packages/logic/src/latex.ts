import { check, fullLines, readCites, scopesOf } from "./check.js";
import { formulaOf, layOut, tidy } from "./formula.js";
import {
  readTable,
  written,
  type Look,
  type ProofDoc,
  type TableDoc,
} from "./model.js";
import { ruleName } from "./rules.js";
import { treeOf, type TreeNode } from "./tree.js";
import { tableOf, value } from "./truth.js";

const SIGNS: Record<string, string> = {
  "¬": "\\neg ",
  "∧": "\\land ",
  "∨": "\\lor ",
  "→": "\\to ",
  "↔": "\\leftrightarrow ",
  "⊥": "\\bot ",
  "⊤": "\\top ",
  "∀": "\\forall ",
  "∃": "\\exists ",
  "~": "{\\sim} ",
  "&": "\\mathbin{\\&} ",
  "⊃": "\\supset ",
  "≡": "\\equiv ",
};
const SMALL = "₀₁₂₃₄₅₆₇₈₉";

/** Text as it is, outside math. */
export const escapeText = (text: string) =>
  text.replace(/[\\{}$&%#_^~]/g, (c) =>
    c === "\\" ? "\\textbackslash{}" : c === "^" || c === "~" ? `\\${c}{}` : `\\${c}`,
  );

const dress = (sign: string, look: Look): string =>
  sign === "¬"
    ? (look.not ?? sign)
    : sign === "∧"
      ? (look.and ?? sign)
      : sign === "→"
        ? (look.if ?? sign)
        : sign === "↔"
          ? (look.iff ?? sign)
          : sign;

/** The signs and letters of a formula as math. */
const math = (text: string, look: Look): string =>
  text
    .replace(/[₀-₉]+/g, (all) => `_{${[...all].map((c) => SMALL.indexOf(c)).join("")}}`)
    // ∀x P(x), with a little space before what it says of x.
    .replace(/([∀∃][a-z](?:_\{\d+\})?) /g, "$1\\, ")
    .replace(/ (?=[∧∨→↔])|(?<=[∧∨→↔]) /g, "")
    .replace(/[¬∧∨→↔⊥⊤∀∃]/g, (sign) => SIGNS[dress(sign, look)] ?? sign)
    .replace(/ (?=[)}]|$)/g, "");

/** A formula as math, without the dollar signs. */
export function formulaTex(text: string, look: Look): string {
  return formulaOf(text) ? math(tidy(text), look) : `\\mbox{${escapeText(text)}}`;
}

/** A rule's name as text, such as $\to$E. */
export const ruleTex = (name: string, look: Look): string =>
  [...name]
    .map((c) => (SIGNS[c] ? `$${SIGNS[dress(c, look)].trim()}$` : escapeText(c)))
    .join("");

export const TREE_PREAMBLE = "\\usepackage{bussproofs}";
export const PROOF_PREAMBLE = "\\usepackage{fitch}";

/** A truth table as a tabular, which needs no package. Null when a formula can't be read. */
export function tableTex(doc: TableDoc): string | null {
  const readings = readTable(doc);
  if (!readings) return null;
  const { look } = doc;
  const { letters, rows } = tableOf(readings.map(({ formula }) => formula));
  const cell = (own: boolean, bold: boolean) => {
    const text = written(own, look);
    const sign = SIGNS[text];
    // \textbf leaves what is between dollar signs as it is.
    if (sign) return bold ? `{\\boldmath$${sign.trim()}$}` : `$${sign.trim()}$`;
    return bold ? `\\textbf{${text}}` : text;
  };
  const groups = readings.map(({ formula, pieces }) => {
    if (look.main)
      return [{ head: `$${math(layOut(pieces), look)}$`, node: formula, main: false }];
    // A bracket stays with the letter or sign it is next to.
    const columns: Array<{ head: string; node: typeof formula; main: boolean }> = [];
    let before = "";
    for (const { text, node } of pieces) {
      if (node) {
        columns.push({ head: before + text, node, main: node === formula });
        before = "";
      } else if (text === "(") before += text;
      else columns.at(-1)!.head += text;
    }
    return columns.map((own) => ({
      ...own,
      head: `$${math(own.head, look)}$`,
      main: own.main && columns.length > 1,
    }));
  });
  const spec = [
    ...(letters.length ? [letters.map(() => "c").join("")] : []),
    ...groups.map((columns) => columns.map(() => "c").join("@{\\ }")),
  ].join("|");
  const head = [
    ...letters.map((own) => `$${math(own, look)}$`),
    ...groups.flat().map((own) => own.head),
  ];
  const body = rows.map((row) =>
    [
      ...letters.map((letter) => cell(row[letter], false)),
      ...groups.flat().map(({ node, main }) => cell(value(node, row), main)),
    ].join(" & "),
  );
  return [
    `\\begin{tabular}{${spec}}`,
    `  ${head.join(" & ")} \\\\ \\hline`,
    ...body.map(
      (row, i) =>
        `  ${i ? "" : "\\rule{0pt}{2.6ex}"}${row}${i < body.length - 1 ? " \\\\" : ""}`,
    ),
    "\\end{tabular}",
  ].join("\n");
}

/** A proof with bars, for the fitch package. */
export function proofTex(doc: ProofDoc): string {
  const lines = fullLines(doc);
  const scopes = scopesOf(lines);
  const out = ["$\\begin{nd}"];
  const indent = (depth: number) => "  ".repeat(depth + 1);
  let open: number[] = [];
  lines.forEach(({ text, rule, typed, cites }, i) => {
    while (open.length && !scopes[i].includes(open.at(-1)!)) {
      open = open.slice(0, -1);
      out.push(`${indent(open.length)}\\close`);
    }
    if (rule === "AS") {
      out.push(`${indent(open.length)}\\open`);
      open = [...open, i];
    }
    const formula = text.trim() ? formulaTex(text, doc.look) : "\\ ";
    const start = `${indent(open.length)}\\${rule === "PR" || rule === "AS" ? "hypo" : "have"} {${i + 1}} {${formula}}`;
    if (rule === "PR" || rule === "AS" || !typed.trim()) {
      out.push(start);
      return;
    }
    const name = ruleTex(rule ? ruleName(rule, doc.rules) : typed, doc.look);
    const read = readCites(cites);
    // The package looks the numbers up, so it only gets the ones that are there.
    const known =
      !("unreadable" in read) &&
      read.every((cite) =>
        ("line" in cite ? [cite.line] : [cite.from, cite.to]).every(
          (own) => own >= 1 && own <= i,
        ),
      );
    out.push(
      known
        ? `${start} \\by{${name}}{${read.map((cite) => ("line" in cite ? cite.line : `${cite.from}-${cite.to}`)).join(",")}}`
        : `${start} \\by{${name} ${escapeText(cites)}}{}`,
    );
  });
  while (open.length) {
    open = open.slice(0, -1);
    out.push(`${indent(open.length)}\\close`);
  }
  return [...out, "\\end{nd}$"].join("\n");
}

const INFER = ["Unary", "Unary", "Binary", "Trinary", "Quaternary", "Quinary"];

/** A proof as a tree, for the bussproofs package. Null when there is none or it is too large. */
export function treeTex(doc: ProofDoc): string | null {
  const tree = treeOf(check(doc));
  if (!tree || tree === "large") return null;
  const out: string[] = [];
  const write = (node: TreeNode) => {
    const formula = formulaTex(node.text, doc.look);
    if (!node.rule && !node.gap) {
      out.push(
        node.closed === undefined
          ? `\\AxiomC{$${formula}$}`
          : `\\AxiomC{$[${formula}]^{${node.closed}}$}`,
      );
      return;
    }
    node.above.forEach(write);
    if (!node.above.length) out.push("\\AxiomC{}");
    const name = node.rule ? ruleTex(ruleName(node.rule, doc.rules), doc.look) : "?";
    const closes = node.closes.length ? `$^{${node.closes.join(",")}}$` : "";
    out.push(
      `\\RightLabel{\\scriptsize ${name}${closes}}`,
      `\\${INFER[node.above.length]}InfC{$${formula}$}`,
    );
  };
  write(tree.root);
  return [
    "\\begin{prooftree}",
    ...out.map((own) => `  ${own}`),
    "\\end{prooftree}",
  ].join("\n");
}
