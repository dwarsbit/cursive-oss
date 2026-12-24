import { edgesOf, noteSide, round, type Edge, type Point } from "./geometry.js";
import type { Rules } from "./grammar.js";
import type { AutomatonDoc } from "./model.js";

/** Units of the drawing for one centimeter in the paper. */
const PER_CM = 60;

const SPECIAL: Record<string, string> = {
  "\\": "\\backslash ",
  "{": "\\{",
  "}": "\\}",
  $: "\\$",
  "&": "\\&",
  "%": "\\%",
  "#": "\\#",
  _: "\\_",
  "^": "\\hat{\\ }",
  "~": "\\sim ",
  ε: "\\varepsilon ",
  λ: "\\lambda ",
  "→": "\\to ",
  "□": "\\square ",
  "∅": "\\emptyset ",
  "∪": "\\cup ",
  // In braces a sign is a symbol, not a sum.
  "-": "{-}",
  "+": "{+}",
  "*": "{*}",
  "/": "{/}",
  "=": "{=}",
  "<": "{<}",
  ">": "{>}",
  "|": "{|}",
  ":": "{:}",
  " ": "\\ ",
};

/** Text as math, letter by letter: a, Z → AZ. */
export const mathText = (text: string): string =>
  [...text]
    .map((c) => SPECIAL[c] ?? c)
    .join("")
    .trimEnd();

/** q12 as q_{12}, and other names as they are. */
export function nameInMath(name: string): string {
  const [, letter, number] = /^(\p{L})_?(\d+)$/u.exec(name) ?? [];
  if (letter) return `${mathText(letter)}_{${number}}`.replace(/\{(\d)\}/, "$1");
  return [...name].length === 1 ? mathText(name) : `\\text{${escapeText(name)}}`;
}

export const escapeText = (text: string) =>
  text.replace(/[\\{}$&%#_^~]/g, (c) =>
    c === "\\" ? "\\textbackslash{}" : c === "^" || c === "~" ? `\\${c}{}` : `\\${c}`,
  );

/** A symbol of a grammar as math: names of one letter as they are, longer ones upright. */
export function symbolInMath(symbol: string, variable: boolean): string {
  const [, name, primes] = /^(.*?)(['’′]*)$/su.exec(symbol)!;
  const tail = "'".repeat([...primes].length);
  if ([...name].length <= 1) return mathText(name) + tail;
  return `\\${variable ? "mathit" : "mathtt"}{${escapeText(name)}}${tail}`;
}

/** Rules as an align* environment, with the sides of one variable together. */
export function grammarTex({ rules, variables }: Pick<Rules, "rules" | "variables">) {
  const side = (symbols: readonly string[]) =>
    symbols.length
      ? symbols.map((s) => symbolInMath(s, variables.has(s))).join(" \\, ")
      : "\\varepsilon";
  const groups = new Map<string, string[]>();
  for (const { left, right } of rules)
    groups.set(side(left), [...(groups.get(side(left)) ?? []), side(right)]);
  return [
    "\\begin{align*}",
    [...groups]
      .map(([left, rights]) => `  ${left} &\\to ${rights.join(" \\mid ")}`)
      .join(" \\\\\n"),
    "\\end{align*}",
  ].join("\n");
}

/** An expression as math: (0|1)*01 with its star raised. A backslash makes a sign a symbol. */
export const expressionTex = (text: string): string =>
  `$${(text.match(/\\.|[^\\]/gsu) ?? [])
    .map((c) =>
      c.startsWith("\\")
        ? mathText(c.slice(1))
        : /[*+?]/.test(c)
          ? `^{${c}}`
          : c === "|"
            ? " \\mid "
            : mathText(c),
    )
    .join("")}$`;

/** A label as math, which puts its own space around commas and arrows. */
const label = (line: string) => `$${mathText(line.replace(/(,) | (→|;) /g, "$1$2"))}$`;

/** A set of states with each of them as math, or a sentence as text. */
const noteText = (note: string) =>
  note.startsWith("{")
    ? `$\\{${note
        .slice(1, -1)
        .split(", ")
        .map((name) => (name === "" ? "" : nameInMath(name)))
        .join(", ")}\\}$`
    : escapeText(note);

/** The preamble line the code needs. */
export const TIKZ_PREAMBLE =
  "\\usepackage{amsmath, amssymb, tikz}\n\\usetikzlibrary{automata, positioning}";

/** An automaton as a tikzpicture, with every state where it is drawn. */
export function automatonTikz(doc: AutomatonDoc): string {
  if (!doc.states.length) return "\\begin{tikzpicture}\n\\end{tikzpicture}";
  const left = Math.min(...doc.states.map((state) => state.x));
  const bottom = Math.max(...doc.states.map((state) => state.y));
  const cm = (units: number) => round(units / PER_CM);
  const id = new Map(doc.states.map((state, i) => [state.id, `s${i}`]));
  const edges = edgesOf(doc);
  const nodes = doc.states.map((state) => {
    const style = [
      "state",
      state.id === doc.start && "initial",
      state.accept && "accepting",
    ].filter(Boolean);
    const note = state.note
      ? `\n  \\node[font=\\scriptsize, ${noteSide(state, edges)}=0pt of ${id.get(state.id)}] {${noteText(state.note)}};`
      : "";
    return `  \\node[${style.join(", ")}] (${id.get(state.id)}) at (${cm(state.x - left)}, ${cm(bottom - state.y)}) {$${nameInMath(state.name)}$};${note}`;
  });
  const arrows = edges.map(
    (edge) =>
      `    (${id.get(edge.from)}) edge${options(edge)} node${edge.lines.length > 1 ? "[align=center]" : ""} {${edge.lines.map(label).join(" \\\\ ")}} (${id.get(edge.to)})`,
  );
  return [
    "\\begin{tikzpicture}[->, >=stealth, auto, initial text=]",
    ...nodes,
    ...(arrows.length ? ["  \\path", `${arrows.join("\n")};`] : []),
    "\\end{tikzpicture}",
  ].join("\n");
}

/** The curve's angles, as TikZ takes them: y up, and to the left of the way it goes. */
function options(edge: Edge): string {
  const angle = (from: Point, to: Point) =>
    Math.round((-Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI);
  if (edge.loop) {
    const middle = {
      x: (edge.start.x + edge.end.x) / 2,
      y: (edge.start.y + edge.end.y) / 2,
    };
    const out = angle(middle, edge.label);
    const side = {
      90: "above",
      [-90]: "below",
      0: "right",
      180: "left",
      [-180]: "left",
    }[out];
    return side
      ? `[loop ${side}]`
      : `[loop, out=${out + 15}, in=${out - 15}, looseness=8]`;
  }
  const bend =
    ((angle(edge.start, edge.controls[0]) - angle(edge.start, edge.end) + 540) % 360) -
    180;
  if (Math.abs(bend) < 2) return "";
  return bend > 0 ? `[bend left=${bend}]` : `[bend right=${-bend}, swap]`;
}
