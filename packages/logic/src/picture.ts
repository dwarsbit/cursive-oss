import { fullLines, scopesOf, check } from "./check.js";
import { tidy } from "./formula.js";
import { glyphsOf, LOW, widthOf, type Face, type Glyph, type Style } from "./glyphs.js";
import type { World } from "./models.js";
import {
  dressed,
  readTable,
  written,
  type Look,
  type ProofDoc,
  type TableDoc,
} from "./model.js";
import { ruleName } from "./rules.js";
import { find, tableOf, value } from "./truth.js";
import { treeOf, type TreeNode } from "./tree.js";

export interface Point {
  x: number;
  y: number;
}
export interface Box extends Point {
  width: number;
  height: number;
}

/** What a picture is made of. */
export type Mark =
  | {
      is: "line";
      from: Point;
      to: Point;
      width: number;
      /** Bends the line this way. */
      by?: Point;
      arrow?: boolean;
      quiet?: boolean;
    }
  | { is: "circle"; at: Point; radius: number }
  /** A soft band behind a row. */
  | { is: "band"; box: Box; kind: "main" | "against" }
  | {
      is: "text";
      /** On the line the letters stand on. */
      at: Point;
      text: string;
      size: number;
      style: Style;
      align?: "middle" | "end";
      bold?: boolean;
      quiet?: boolean;
    };
export type TextMark = Extract<Mark, { is: "text" }>;

export interface Picture {
  box: Box;
  marks: Mark[];
  face: Face;
}

const SIZE = 17;
const HAIR = 0.8;
const MARGIN = 12;

const around = (width: number, height: number): Box => ({
  x: -MARGIN,
  y: -MARGIN,
  width: width + 2 * MARGIN,
  height: height + 2 * MARGIN,
});

const shown = (text: string, look: Look) => dressed(tidy(text), look);

/**
 * A truth table as a textbook prints it; null when a formula can't be read. With `blank` the
 * values of the formulas are left open, for a table someone fills in.
 */
export function tablePicture(
  doc: TableDoc,
  face: Face = "times",
  { blank = false }: { blank?: boolean } = {},
): Picture | null {
  const readings = readTable(doc);
  if (!readings) return null;
  const table = tableOf(readings.map(({ formula }) => formula));
  const { letters, rows } = table;
  const found = find(doc.mode, table);
  const against = found.is === "invalid" && !blank ? found.rows : [];
  const marks: Mark[] = [];
  const bands: Mark[] = [];
  const [row, head] = [25, 28];
  const height = head + 6 + rows.length * row;
  const base = (i: number) => head + 6 + i * row + 17;
  const cell = (x: number, i: number, own: boolean, bold = false, quiet = false) =>
    marks.push({
      is: "text",
      at: { x, y: base(i) },
      text: written(own, doc.look),
      size: SIZE - 1,
      style: "words",
      align: "middle",
      ...(bold ? { bold } : {}),
      ...(quiet ? { quiet } : {}),
    });
  const title = (x: number, text: string) =>
    marks.push({
      is: "text",
      at: { x, y: 17 },
      text,
      size: SIZE,
      style: "math",
      align: "middle",
    });

  let x = 0;
  for (const letter of letters) {
    title(x + 14, letter);
    rows.forEach((own, i) => cell(x + 14, i, own[letter]));
    x += 28;
  }
  readings.forEach(({ formula, pieces }, index) => {
    if (letters.length || index)
      marks.push({
        is: "line",
        from: { x: x + 5, y: 0 },
        to: { x: x + 5, y: height },
        width: HAIR,
        // The conclusion stands apart from the premises.
        ...(doc.mode === "argument" && index === readings.length - 1 && index
          ? {}
          : { quiet: true }),
      });
    x += 18;
    for (const { text, node } of pieces) {
      const own = dressed(text, doc.look);
      const wide = widthOf(own, "math", face) * SIZE;
      const air = node && node !== formula && !doc.look.main ? 14 : 12;
      const width = node && !doc.look.main ? Math.max(wide, air) + 5 : wide + 3;
      const middle = x + width / 2;
      title(middle, own);
      if (node && (node === formula || !doc.look.main)) {
        if (node === formula && pieces.length > 1)
          bands.push({
            is: "band",
            box: { x: middle - 11, y: 0, width: 22, height },
            kind: "main",
          });
        rows.forEach((values, i) => {
          if (!blank)
            cell(middle, i, value(node, values), node === formula, node !== formula);
          else
            marks.push({
              is: "line",
              from: { x: middle - 4, y: base(i) },
              to: { x: middle + 4, y: base(i) },
              width: 1,
              quiet: true,
            });
        });
      }
      x += width;
    }
    x += 8;
  });
  for (const i of against)
    bands.push({
      is: "band",
      box: { x: 0, y: head + 6 + i * row, width: x, height: row },
      kind: "against",
    });
  marks.push({ is: "line", from: { x: 0, y: head }, to: { x, y: head }, width: 1.2 });
  return { box: around(x, height), marks: [...bands, ...marks], face };
}

/** A proof with a bar for each subproof, and a band behind the lines in `wrong`. */
export function proofPicture(
  doc: ProofDoc,
  face: Face = "times",
  { wrong = [] }: { wrong?: readonly number[] } = {},
): Picture {
  const lines = fullLines(doc);
  const scopes = scopesOf(lines);
  const marks: Mark[] = [];
  const [row, step, left] = [27, 20, 28];
  const base = (i: number) => i * row + 18;
  const texts = lines.map(({ text }) => shown(text, doc.look));
  const start = (i: number) => left + (scopes[i].length + 1) * step - 8;
  const wide = (i: number) => widthOf(texts[i], "math", face) * SIZE;
  const rules = Math.max(150, ...lines.map((_, i) => start(i) + wide(i))) + 44;
  let right = rules;
  const text = (x: number, i: number, own: string, more: Partial<TextMark>) =>
    marks.push({
      is: "text",
      at: { x, y: base(i) },
      text: own,
      size: SIZE,
      style: "words",
      ...more,
    });
  const bar = (depth: number, from: number, to: number, under: number | null) => {
    const x = left + depth * step;
    marks.push({
      is: "line",
      from: { x, y: from * row + (from ? 4 : 0) },
      to: { x, y: (to + 1) * row },
      width: 1,
    });
    if (under !== null) {
      const y = (under + 1) * row;
      const long = Math.max(36, start(under) - x + wide(under) + 8);
      marks.push({ is: "line", from: { x, y }, to: { x: x + long, y }, width: 1 });
    }
  };
  const premises = lines.filter(({ rule }) => rule === "PR").length;
  if (lines.length) bar(0, 0, lines.length - 1, premises ? premises - 1 : null);
  lines.forEach(({ rule, typed, cites }, i) => {
    if (rule === "AS") {
      let end = i;
      while (scopes[end + 1]?.includes(i)) end++;
      bar(scopes[i].length, i, end, i);
    }
    text(left - 12, i, `${i + 1}`, { align: "end", quiet: true, size: SIZE - 2 });
    text(start(i), i, texts[i], { style: "math" });
    const name =
      rule && rule !== "PR" && rule !== "AS"
        ? ruleName(rule, doc.rules)
        : (rule ?? typed);
    const own = dressed(name, doc.look);
    text(rules, i, own, {});
    const after = rules + widthOf(own, "words", face) * SIZE + 8;
    text(after, i, cites, {});
    right = Math.max(right, after + widthOf(cites, "words", face) * SIZE);
  });
  const bands = wrong.map((i): Mark => ({
    is: "band",
    box: { x: 0, y: i * row, width: right, height: row },
    kind: "against",
  }));
  return {
    box: around(right, Math.max(1, lines.length) * row),
    marks: [...bands, ...marks],
    face,
  };
}

/** Part of a tree: the formula at the bottom starts at `at` and is `own` wide. */
interface Grown {
  marks: Mark[];
  width: number;
  height: number;
  at: number;
  own: number;
}

/** A proof as a tree; null when there is none, or it is too large to draw. */
export function treePicture(doc: ProofDoc, face: Face = "times"): Picture | null {
  const tree = treeOf(check(doc));
  if (!tree || tree === "large") return null;
  const row = 30;
  const label = SIZE - 4;

  // Everything counts up from the formula at the bottom, whose line is at 0.
  const grow = (node: TreeNode): Grown => {
    const text = shown(node.text, doc.look);
    const closed = node.closed !== undefined;
    const written = closed ? `[${text}]` : text;
    const own = widthOf(written, "math", face) * SIZE;
    const number = closed ? `${node.closed}` : "";
    const said = (x: number): Mark[] => [
      {
        is: "text",
        at: { x, y: 0 },
        text: written,
        size: SIZE,
        style: "math",
        ...(closed ? { quiet: true } : {}),
      },
      ...(number
        ? [
            {
              is: "text",
              at: { x: x + own + 1, y: -7 },
              text: number,
              size: 11,
              style: "words",
              quiet: true,
            } as const,
          ]
        : []),
    ];
    if (!node.rule && !node.gap)
      return {
        marks: said(0),
        width: own + number.length * 7,
        height: row,
        at: 0,
        own,
      };

    const above = node.above.map(grow);
    const gap = 26;
    let x = 0;
    const places = above.map((part) => {
      const from = x;
      x += part.width + gap;
      return from;
    });
    const first = above.length ? places[0] + above[0].at : 0;
    const last = above.length
      ? places.at(-1)! + above.at(-1)!.at + above.at(-1)!.own
      : 0;
    const middle = (first + last) / 2;
    const from = Math.min(first, middle - own / 2);
    const to = Math.max(last, middle + own / 2);
    // Room on the left when the formula is wider than what is above it.
    const shift = Math.max(0, -from);
    const height = Math.max(row, ...above.map((part) => part.height));
    const name = node.rule ? dressed(ruleName(node.rule, doc.rules), doc.look) : "?";
    const y = -21;
    const marks = above.flatMap((part, i) =>
      part.marks.map((mark) => moved(mark, places[i] + shift, -row)),
    );
    marks.push(
      {
        is: "line",
        from: { x: from + shift, y },
        to: { x: to + shift, y },
        width: HAIR,
      },
      {
        is: "text",
        at: { x: to + shift + 5, y: y + 4 },
        text: name,
        size: label,
        style: "words",
        quiet: true,
      },
      ...said(middle - own / 2 + shift),
    );
    let right = to + shift + 5 + widthOf(name, "words", face) * label;
    if (node.closes.length) {
      const text = node.closes.join(",");
      marks.push({
        is: "text",
        at: { x: right + 1, y: y - 1 },
        text,
        size: 10,
        style: "words",
        quiet: true,
      });
      right += 1 + widthOf(text, "words", face) * 10;
    }
    return {
      marks,
      width: Math.max(right, ...above.map((part, i) => places[i] + shift + part.width)),
      height: height + row,
      at: middle - own / 2 + shift,
      own,
    };
  };
  const { marks, width, height } = grow(tree.root);
  return {
    box: around(width, height),
    marks: marks.map((mark) => moved(mark, 0, height - 8)),
    face,
  };
}

function moved(mark: Mark, x: number, y: number): Mark {
  const by = (point: Point): Point => ({ x: point.x + x, y: point.y + y });
  switch (mark.is) {
    case "line":
      return {
        ...mark,
        from: by(mark.from),
        to: by(mark.to),
        ...(mark.by ? { by: by(mark.by) } : {}),
      };
    case "band":
      return { ...mark, box: { ...mark.box, ...by(mark.box) } };
    default:
      return { ...mark, at: by(mark.at) };
  }
}

/** The radius of a thing in a picture of a world. */
export const THING = 25;

/** Where the things of a world stand: next to each other, or in a ring. */
export function placesOf(size: number): Point[] {
  if (size === 1) return [{ x: 0, y: 0 }];
  const far = Math.max(70, (size * 112) / (2 * Math.PI));
  const turn = size === 2 ? Math.PI : -Math.PI / 2;
  return Array.from({ length: size }, (_, i) => {
    const angle = turn + (i * 2 * Math.PI) / size;
    return { x: far * Math.cos(angle), y: far * Math.sin(angle) };
  });
}

/** A world as dots, with what is true of each and arrows for what is true between two. */
export function worldPicture(
  world: World,
  called: readonly string[],
  face: Face = "times",
): Picture {
  const places = placesOf(world.size);
  const marks: Mark[] = [];
  const holds = Object.entries(world.holds);
  const label = (at: Point, text: string, quiet = false) =>
    marks.push({
      is: "text",
      at,
      text,
      size: 14,
      style: "math",
      align: "middle",
      ...(quiet ? { quiet } : {}),
    });

  // One arrow for every relation between the same two.
  const arrows = new Map<string, string[]>();
  const relations = holds.filter(([name]) => name.endsWith("/2"));
  for (const [name, all] of relations)
    for (const [from, to] of all) {
      const own = `${from},${to}`;
      arrows.set(own, [...(arrows.get(own) ?? []), name.slice(0, -2)]);
    }
  for (const [own, names] of arrows) {
    const [from, to] = own.split(",").map(Number);
    const [a, b] = [places[from], places[to]];
    const text = relations.length > 1 ? names.join(", ") : "";
    if (from === to) {
      const long = Math.hypot(a.x, a.y);
      const out = long ? { x: a.x / long, y: a.y / long } : { x: 0, y: -1 };
      const side = { x: -out.y, y: out.x };
      const end = (sign: number): Point => ({
        x: a.x + (out.x * 0.86 + side.x * 0.5 * sign) * THING,
        y: a.y + (out.y * 0.86 + side.y * 0.5 * sign) * THING,
      });
      const tip = (by: number, sign = 0): Point => ({
        x: a.x + out.x * THING * by + side.x * THING * sign,
        y: a.y + out.y * THING * by + side.y * THING * sign,
      });
      marks.push(
        { is: "line", from: end(-1), to: tip(1.95), by: tip(2, -0.95), width: 1.4 },
        {
          is: "line",
          from: tip(1.95),
          to: end(1),
          by: tip(2, 0.95),
          width: 1.4,
          arrow: true,
        },
      );
      if (text) label({ x: tip(2.45).x, y: tip(2.45).y + 5 }, text);
      continue;
    }
    const long = Math.hypot(b.x - a.x, b.y - a.y);
    const along = { x: (b.x - a.x) / long, y: (b.y - a.y) / long };
    const side = { x: along.y, y: -along.x };
    const bend = arrows.has(`${to},${from}`) ? 30 : 0;
    const lean = bend ? 0.42 : 0;
    const rim = THING * Math.sqrt(1 - lean * lean);
    marks.push({
      is: "line",
      from: {
        x: a.x + along.x * rim + side.x * lean * THING,
        y: a.y + along.y * rim + side.y * lean * THING,
      },
      to: {
        x: b.x - along.x * rim + side.x * lean * THING,
        y: b.y - along.y * rim + side.y * lean * THING,
      },
      ...(bend
        ? {
            by: {
              x: (a.x + b.x) / 2 + side.x * (bend + 14),
              y: (a.y + b.y) / 2 + side.y * (bend + 14),
            },
          }
        : {}),
      width: 1.4,
      arrow: true,
    });
    if (text) {
      const off =
        (bend ? 34 : 12) + (Math.abs(side.x) * widthOf(text, "math", face) * 14) / 2;
      label(
        {
          x: (a.x + b.x) / 2 + side.x * off,
          y: (a.y + b.y) / 2 + side.y * off + 5,
        },
        text,
      );
    }
  }
  places.forEach((at, i) => {
    const own = holds
      .filter(([name, all]) => name.endsWith("/1") && all.some(([one]) => one === i))
      .map(([name]) => name.slice(0, -2));
    marks.push({ is: "circle", at, radius: THING });
    marks.push({
      is: "text",
      at: { x: at.x, y: at.y + (own.length ? -1 : 5) },
      text: called[i] ?? `${i + 1}`,
      size: 14,
      style: "words",
      align: "middle",
    });
    if (own.length) label({ x: at.x, y: at.y + 14 }, own.join(", "));
    // What it is called in the formulas, outside the ring and next to where a loop is.
    const named = Object.keys(world.names).filter((name) => world.names[name] === i);
    if (named.length) {
      const text = named.join(" = ");
      const angle = (at.x || at.y ? Math.atan2(at.y, at.x) : -Math.PI / 2) + 0.95;
      const far =
        THING + 9 + (widthOf(text, "math", face) * 14 * Math.abs(Math.cos(angle))) / 2;
      label(
        { x: at.x + Math.cos(angle) * far, y: at.y + Math.sin(angle) * far + 5 },
        text,
        true,
      );
    }
  });

  const box = boundsOf(marks, face);
  return {
    box: {
      x: box.x - MARGIN,
      y: box.y - MARGIN,
      width: box.width + 2 * MARGIN,
      height: box.height + 2 * MARGIN,
    },
    marks,
    face,
  };
}

function boundsOf(marks: readonly Mark[], face: Face): Box {
  const points = marks.flatMap((mark): Point[] => {
    if (mark.is === "line") return [mark.from, mark.to, ...(mark.by ? [mark.by] : [])];
    if (mark.is === "circle") {
      const { at, radius: r } = mark;
      return [
        { x: at.x - r, y: at.y - r },
        { x: at.x + r, y: at.y + r },
      ];
    }
    if (mark.is === "band") return [];
    const { left, width } = setText(mark, face);
    return [
      { x: left, y: mark.at.y - mark.size * 0.75 },
      { x: left + width, y: mark.at.y + mark.size * 0.25 },
    ];
  });
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

export const round = (value: number) => Math.round(value * 100) / 100 || 0;

/** Where the characters of a text go. */
export function setText(
  mark: TextMark,
  face: Face,
): { left: number; width: number; glyphs: Array<Glyph & { at: Point; size: number }> } {
  const { glyphs, width: own } = glyphsOf(mark.text, mark.style, face);
  const width = own * mark.size;
  const left =
    mark.at.x -
    (mark.align === "middle" ? width / 2 : mark.align === "end" ? width : 0);
  return {
    left,
    width,
    glyphs: glyphs.map((glyph) => ({
      ...glyph,
      at: {
        x: left + glyph.x * mark.size,
        y: mark.at.y + (glyph.low ? mark.size * 0.17 : 0),
      },
      size: glyph.low ? mark.size * LOW : mark.size,
    })),
  };
}

/** The three points of an arrow's head. */
export function arrowHead(end: Point, before: Point, size = 9): [Point, Point, Point] {
  const angle = Math.atan2(end.y - before.y, end.x - before.x);
  const back = (turn: number): Point => ({
    x: end.x - Math.cos(angle + turn) * size,
    y: end.y - Math.sin(angle + turn) * size,
  });
  return [end, back(0.42), back(-0.42)];
}

export interface SvgOptions {
  ink?: string;
  quiet?: string;
  /** Behind the picture; without it the picture is see-through. */
  paper?: string;
  /** Behind the main column, and behind a row that is a counterexample. */
  main?: string;
  against?: string;
  /** Rules with the fonts the picture needs, for a picture in KaTeX's. */
  css?: string;
  /** Pixels for one unit, for a larger or smaller picture. */
  scale?: number;
}

const FAMILY: Record<Face, { italic: string; upright: string }> = {
  times: {
    italic: "Times New Roman, Times, STIX Two Text, serif",
    upright: "Times New Roman, Times, STIX Two Math, Cambria Math, serif",
  },
  katex: {
    italic: "KaTeX_Math, Times New Roman, serif",
    upright: "KaTeX_Main, KaTeX_AMS, Times New Roman, serif",
  },
};

const escape = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
  );
const at = ({ x, y }: Point) => `${round(x)} ${round(y)}`;

export const linePath = (mark: Extract<Mark, { is: "line" }>): string =>
  `M${at(mark.from)}${mark.by ? `Q${at(mark.by)} ` : "L"}${at(mark.to)}`;

/** The parts of a drawing, as SVG elements in a text. */
export function svgMarks({ marks, face }: Picture, options: SvgOptions = {}): string {
  const {
    ink = "#111111",
    quiet = "#6b6470",
    paper,
    main = "#eaf2f6",
    against = "#fbeaec",
  } = options;
  return marks
    .map((mark) => {
      switch (mark.is) {
        case "band": {
          const { x, y, width, height } = mark.box;
          return `<rect x="${round(x)}" y="${round(y)}" width="${round(width)}" height="${round(height)}" fill="${mark.kind === "main" ? main : against}"/>`;
        }
        case "circle":
          return `<circle cx="${round(mark.at.x)}" cy="${round(mark.at.y)}" r="${mark.radius}" fill="${paper ?? "none"}" stroke="${ink}" stroke-width="1.4"/>`;
        case "line": {
          const color = mark.quiet ? quiet : ink;
          const faint = mark.quiet ? ' stroke-opacity="0.45"' : "";
          const head = mark.arrow
            ? `<path d="M${arrowHead(mark.to, mark.by ?? mark.from)
                .map(at)
                .join("L")}Z" fill="${color}"/>`
            : "";
          return `<path d="${linePath(mark)}" fill="none" stroke="${color}" stroke-width="${mark.width}"${faint}/>${head}`;
        }
        default: {
          const { glyphs } = setText(mark, face);
          const color = mark.quiet ? quiet : ink;
          // Each character has its own place, so the picture is the same with another font.
          return glyphs
            .map(
              (glyph) =>
                `<text x="${round(glyph.at.x)}" y="${round(glyph.at.y)}" font-family="${FAMILY[face][glyph.italic ? "italic" : "upright"]}" font-size="${round(glyph.size)}"${glyph.italic ? ' font-style="italic"' : ""}${mark.bold ? ' font-weight="700"' : ""} fill="${color}">${escape(glyph.char)}</text>`,
            )
            .join("");
        }
      }
    })
    .join("");
}

/** A picture as an SVG file. */
export function toSvg(picture: Picture, options: SvgOptions = {}): string {
  const { box } = picture;
  const { paper, css, scale = 1 } = options;
  const [width, height] = [round(box.width), round(box.height)];
  const style = css ? `<style>${css}</style>` : "";
  const back = paper
    ? `<rect x="${round(box.x)}" y="${round(box.y)}" width="${width}" height="${height}" fill="${paper}"/>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${round(width * scale)}" height="${round(height * scale)}" viewBox="${round(box.x)} ${round(box.y)} ${width} ${height}">${style}${back}${svgMarks(picture, options)}</svg>\n`;
}
