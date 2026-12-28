import {
  boundsOf,
  edgesOf,
  edgePath,
  LINE,
  noteAt,
  RADIUS,
  round,
  START_ARROW,
  type Box,
  type Edge,
  type Point,
} from "./geometry.js";
import { expressionMath, nameMath, shiftOf, SMALL, type Piece } from "./math.js";
import type { AutomatonDoc, State } from "./model.js";

/** What a picture is made of: enough for an automaton, a parse tree and an L-system. */
export type Mark =
  | {
      is: "line";
      /** Where it starts, then straight lines (one point), or curves (two or three). */
      from: Point;
      parts: Point[][];
      width: number;
      arrow?: boolean;
      /** Filled instead of drawn along. */
      filled?: boolean;
      /** From 0, light, to 1, the full color. */
      ink?: number;
    }
  | { is: "circle"; at: Point; radius: number; width: number }
  | {
      is: "text";
      at: Point;
      text: string;
      size: number;
      mono?: boolean;
      /** The same text as math, q₀ for q0, at its own size, where a picture can set it. */
      math?: { pieces: Piece[]; size: number };
      quiet?: boolean;
    };

export interface Picture {
  box: Box;
  marks: Mark[];
}

const MARGIN = 12;
/** What is on an arrow, in math type. */
export const LABEL_MATH = 17.5;

export const padded = ({ x, y, width, height }: Box, by = MARGIN): Box => ({
  x: x - by,
  y: y - by,
  width: width + 2 * by,
  height: height + 2 * by,
});

export function pictureOf(doc: AutomatonDoc): Picture {
  return drawAutomaton(doc.states, edgesOf(doc), doc.start);
}

export function drawAutomaton(
  states: readonly State[],
  edges: readonly Edge[],
  start: string | null,
): Picture {
  const marks: Mark[] = [];
  for (const edge of edges) {
    marks.push({
      is: "line",
      from: edge.start,
      parts: [[...edge.controls, edge.end]],
      width: 1.5,
      arrow: true,
    });
    edge.lines.forEach((text, i) =>
      marks.push({
        is: "text",
        at: {
          x: edge.label.x,
          y: edge.label.y + (i - (edge.lines.length - 1) / 2) * LINE,
        },
        text,
        size: 14,
        mono: true,
        math: { pieces: expressionMath(text), size: LABEL_MATH },
      }),
    );
  }
  for (const state of states) {
    const { x, y } = state;
    if (state.id === start)
      marks.push({
        is: "line",
        from: { x: x - RADIUS - START_ARROW, y },
        parts: [[{ x: x - RADIUS, y }]],
        width: 1.5,
        arrow: true,
      });
    marks.push({ is: "circle", at: { x, y }, radius: RADIUS, width: 1.5 });
    if (state.accept)
      marks.push({ is: "circle", at: { x, y }, radius: RADIUS - 5, width: 1.5 });
    marks.push({
      is: "text",
      at: { x, y },
      text: state.name,
      size: nameSize(state.name),
      math: { pieces: nameMath(state.name), size: nameMathSize(state.name) },
    });
    if (state.note)
      marks.push({
        is: "text",
        at: noteAt(state, edges),
        text: state.note,
        size: 12,
        mono: true,
        quiet: true,
      });
  }
  return { box: padded(boundsOf(states, edges, start)), marks };
}

/** A long name gets smaller so it stays inside its circle. */
export const nameSize = (name: string): number =>
  Math.max(7, Math.min(14, 84 / Math.max(1, [...name].length)));

/** The same in math type, whose letters are smaller for their size. */
export const nameMathSize = (name: string): number =>
  nameSize(name) * ([...name].length < 4 ? 1.45 : 1.15);

/** The three points of an arrow's head at its end, coming from the last point before it. */
export function arrowHead(end: Point, before: Point, size = 9): [Point, Point, Point] {
  const angle = Math.atan2(end.y - before.y, end.x - before.x);
  const back = (turn: number): Point => ({
    x: end.x - Math.cos(angle + turn) * size,
    y: end.y - Math.sin(angle + turn) * size,
  });
  return [end, back(0.42), back(-0.42)];
}

/** The point an arrow's line comes from at its very end. */
export function beforeEnd(mark: Extract<Mark, { is: "line" }>): Point {
  const last = mark.parts.at(-1)!;
  return last.at(-2) ?? mark.parts.at(-2)?.at(-1) ?? mark.from;
}

const escape = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
  );

const at = ({ x, y }: Point) => `${round(x)} ${round(y)}`;

export function linePath(mark: Extract<Mark, { is: "line" }>): string {
  return `M${at(mark.from)}${mark.parts
    .map((points) => `${" LQC"[points.length]}${points.map(at).join(" ")}`)
    .join("")}`;
}

export interface SvgOptions {
  ink?: string;
  quiet?: string;
  /** Behind the picture; without it the picture is see-through. */
  paper?: string;
  /** Pixels for one unit, for a larger or smaller picture. */
  scale?: number;
}

/** Math type: KaTeX's fonts where they are, or the serif fonts every computer has. */
function mathText(
  { x, y }: Point,
  { pieces, size }: { pieces: Piece[]; size: number },
  ink: string,
): string {
  const spans = pieces.map((piece, i) => {
    const own = shiftOf(piece);
    const move = own - (i ? shiftOf(pieces[i - 1]!) : 0);
    const look = [
      piece.look === "letter" &&
        ` font-family="KaTeX_Math, 'Times New Roman', Times, serif" font-style="italic"`,
      move && ` dy="${round(move * size)}"`,
      own && ` font-size="${round(size * SMALL)}"`,
    ];
    return `<tspan${look.filter(Boolean).join("")}>${escape(piece.text)}</tspan>`;
  });
  return `<text x="${round(x)}" y="${round(y + size * 0.27)}" font-family="KaTeX_Main, 'Times New Roman', Times, serif" font-size="${round(size)}" text-anchor="middle" fill="${ink}" xml:space="preserve">${spans.join("")}</text>`;
}

/** A picture as an SVG file, with fonts every computer has. */
export function toSvg({ box, marks }: Picture, options: SvgOptions = {}): string {
  const { ink = "#111111", quiet = "#6b6470", paper, scale = 1 } = options;
  const out = marks.map((mark) => {
    if (mark.is === "circle")
      return `<circle cx="${round(mark.at.x)}" cy="${round(mark.at.y)}" r="${mark.radius}" fill="${mark.radius === RADIUS ? (paper ?? "#ffffff") : "none"}" stroke="${ink}" stroke-width="${mark.width}"/>`;
    if (mark.is === "text" && mark.math)
      return mathText(mark.at, mark.math, mark.quiet ? quiet : ink);
    if (mark.is === "text")
      return `<text x="${round(mark.at.x)}" y="${round(mark.at.y + mark.size * 0.35)}" font-family="${mark.mono ? "ui-monospace, Menlo, Consolas, monospace" : "Helvetica, Arial, sans-serif"}" font-size="${round(mark.size)}" text-anchor="middle" fill="${mark.quiet ? quiet : ink}">${escape(mark.text)}</text>`;
    const path = linePath(mark);
    const light =
      mark.ink !== undefined && mark.ink < 1 ? ` opacity="${mark.ink}"` : "";
    if (mark.filled) return `<path d="${path}" fill="${ink}"${light}/>`;
    const head = mark.arrow
      ? `<path d="M${arrowHead(mark.parts.at(-1)!.at(-1)!, beforeEnd(mark)).map(at).join("L")}Z" fill="${ink}"/>`
      : "";
    return `<path d="${path}" fill="none" stroke="${ink}" stroke-width="${round(mark.width)}" stroke-linecap="round" stroke-linejoin="round"${light}/>${head}`;
  });
  const [width, height] = [round(box.width), round(box.height)];
  const back = paper
    ? `<rect x="${round(box.x)}" y="${round(box.y)}" width="${width}" height="${height}" fill="${paper}"/>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${round(width * scale)}" height="${round(height * scale)}" viewBox="${round(box.x)} ${round(box.y)} ${width} ${height}">${back}${out.join("")}</svg>\n`;
}

export { edgePath };
