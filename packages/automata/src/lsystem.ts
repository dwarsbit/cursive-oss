import type { Box, Point } from "./geometry.js";
import { round } from "./geometry.js";
import type { LSystemDoc } from "./model.js";
import { padded, type Mark, type Picture } from "./picture.js";

/** Symbols the drawing turtle does something with; every other one is only rewritten. */
export const TURTLE = {
  draw: "FGg",
  move: "f",
  right: "+",
  left: "-",
  around: "|",
  save: "[",
  restore: "]",
  open: "{",
  close: "}",
} as const;

const DRAWS = new Set(TURTLE.draw);
/** What a context looks past: these say how to draw, not what is next to what. */
const SKIPPED = new Set("+-|{}");

export interface LRule {
  line: number;
  symbol: string;
  /** What has to be before and after the symbol, or nothing. */
  before: string[];
  after: string[];
  /** Out of 100; null shares what the others leave. */
  chance: number | null;
  right: string[];
}

export interface LProblem {
  line: number;
  why: "arrow" | "left" | "chance" | "context";
}

export interface LSystem {
  start: string[];
  rules: LRule[];
  problems: LProblem[];
}

const ARROW = /→|⟶|->|::=/u;
/** Every character is a symbol; spaces only make a rule easier to read. */
const symbolsOf = (text: string) => [...text.replace(/[\sελ]/gu, "")];

/**
 * Reads rules, one on a line: `F → F+F`, `50% F → FF` for a rule that is used half of the time,
 * and `A < F > B → G` for one that needs A before the symbol and B after it.
 */
export function readLSystem({ start, text }: Pick<LSystemDoc, "start" | "text">) {
  const rules: LRule[] = [];
  const problems: LProblem[] = [];
  text.split(/\r?\n/).forEach((own, line) => {
    if (!own.trim()) return;
    const arrow = ARROW.exec(own);
    if (!arrow) return problems.push({ line, why: "arrow" });
    let left = own.slice(0, arrow.index);
    const percent = /^\s*(\d+(?:[.,]\d+)?)\s*%/.exec(left);
    const chance = percent ? Number(percent[1].replace(",", ".")) : null;
    if (percent) left = left.slice(percent[0].length);
    if (chance !== null && chance > 100) return problems.push({ line, why: "chance" });
    const parts = /^(?:([^<>]*)<)?([^<>]*)(?:>([^<>]*))?$/u.exec(left);
    if (!parts) return problems.push({ line, why: "context" });
    const [before, symbol, after] = parts.slice(1).map((part) => symbolsOf(part ?? ""));
    if (symbol.length !== 1)
      return problems.push({ line, why: symbol.length ? "context" : "left" });
    rules.push({
      line,
      symbol: symbol[0],
      before,
      after,
      chance,
      right: symbolsOf(own.slice(arrow.index + arrow[0].length)),
    });
  });
  return { start: symbolsOf(start), rules, problems } satisfies LSystem;
}

/** Whether growing it twice can give two drawings. */
export const hasChance = ({ rules }: Pick<LSystem, "rules">): boolean =>
  rules.some(
    (rule, i) =>
      (rule.chance !== null && rule.chance < 100) ||
      rules.some(
        (other, j) =>
          j > i &&
          other.symbol === rule.symbol &&
          other.before.join("") === rule.before.join("") &&
          other.after.join("") === rule.after.join(""),
      ),
  );

/** Numbers from 0 to 1 that are the same for the same seed (mulberry32). */
function random(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Where each bracket's other half is; one without is left out. */
function pairs(word: readonly string[]): Map<number, number> {
  const found = new Map<number, number>();
  const open: number[] = [];
  word.forEach((symbol, i) => {
    if (symbol === "[") open.push(i);
    else if (symbol === "]" && open.length) {
      const start = open.pop()!;
      found.set(start, i);
      found.set(i, start);
    }
  });
  return found;
}

/** The symbols before a place are on the way to it: a branch that ended is not. */
function follows(
  word: readonly string[],
  at: number,
  before: readonly string[],
  half: Map<number, number>,
): boolean {
  let i = at - 1;
  for (let left = before.length - 1; left >= 0; i--) {
    while (i >= 0 && (SKIPPED.has(word[i]) || word[i] === "[" || word[i] === "]")) {
      if (word[i] === "]") i = half.get(i) ?? i;
      i--;
    }
    if (i < 0 || word[i] !== before[left--]) return false;
  }
  return true;
}

/** The symbols after a place, along the same branch: the ones on a side branch don't count. */
function leads(
  word: readonly string[],
  at: number,
  after: readonly string[],
  half: Map<number, number>,
): boolean {
  let i = at + 1;
  for (const wanted of after) {
    while (i < word.length && (SKIPPED.has(word[i]) || word[i] === "[")) {
      if (word[i] === "[") i = half.get(i) ?? i;
      i++;
    }
    if (word[i] !== wanted) return false;
    i++;
  }
  return true;
}

/** A word longer than this is too slow to draw, and too dense to see. */
export const MOST_SYMBOLS = 250_000;

export interface Grown {
  word: string[];
  /** The rounds it got to: fewer than asked for when the word gets too long. */
  rounds: number;
}

/** Rewrites every symbol at once, round after round. A round always grows the same way. */
export function grow(
  { start, rules }: Pick<LSystem, "start" | "rules">,
  rounds: number,
  seed: number,
): Grown {
  const bySymbol = new Map<string, LRule[]>();
  for (const rule of rules)
    bySymbol.set(rule.symbol, [...(bySymbol.get(rule.symbol) ?? []), rule]);
  const contexts = rules.some(({ before, after }) => before.length || after.length);

  let word = start;
  for (let done = 0; done < rounds; done++) {
    const roll = random(seed * 7919 + done);
    const half = contexts ? pairs(word) : new Map<number, number>();
    const next: string[] = [];
    for (let i = 0; i < word.length; i++) {
      const own = bySymbol.get(word[i]);
      const rule = own && choose(own, word, i, half, roll);
      if (rule) for (const symbol of rule.right) next.push(symbol);
      else next.push(word[i]);
      if (next.length > MOST_SYMBOLS) return { word, rounds: done };
    }
    word = next;
  }
  return { word, rounds };
}

function choose(
  rules: LRule[],
  word: readonly string[],
  at: number,
  half: Map<number, number>,
  roll: () => number,
): LRule | null {
  // A rule that looks at what is around goes before one that doesn't.
  const near = rules.filter(
    ({ before, after }) =>
      (before.length || after.length) &&
      follows(word, at, before, half) &&
      leads(word, at, after, half),
  );
  const fit = near.length
    ? near
    : rules.filter(({ before, after }) => !before.length && !after.length);
  if (!fit.length) return null;
  if (fit.length === 1 && fit[0].chance === null) return fit[0];
  const said = fit.reduce((sum, { chance }) => sum + (chance ?? 0), 0);
  const open = fit.filter(({ chance }) => chance === null).length;
  const rest = open ? Math.max(0, 100 - said) / open : 0;
  let place = roll() * Math.max(100, said);
  for (const rule of fit) {
    place -= rule.chance ?? rest;
    if (place < 0) return rule;
  }
  // The rest of the time the symbol stays.
  return null;
}

/** Lines drawn without lifting the pen. */
export interface Stroke {
  points: Point[];
  /** How many branches it is away from the trunk. */
  depth: number;
}

export interface Turtle {
  strokes: Stroke[];
  /** The areas between { and }. */
  areas: Point[][];
  lines: number;
  /** Around everything, also when nothing is drawn. */
  box: Box;
}

/** The longest side of a drawing, so that the width of a line means the same in each. */
const SIDE = 640;

/** Walks along a word and draws. Up is 90°. */
export function walk(
  word: readonly string[],
  { angle, heading }: Pick<LSystemDoc, "angle" | "heading">,
): Turtle {
  let [x, y, turn] = [0, 0, heading];
  const saved: Array<[number, number, number]> = [];
  const strokes: Stroke[] = [];
  const areas: Point[][] = [];
  const open: Point[][] = [];
  let stroke: Stroke | null = null;
  let lines = 0;
  let [left, right, top, bottom] = [0, 0, 0, 0];
  for (const symbol of word) {
    const draws = DRAWS.has(symbol);
    if (draws || symbol === TURTLE.move) {
      if (draws && !stroke) {
        stroke = { points: [{ x, y }], depth: saved.length };
        strokes.push(stroke);
      }
      const radians = (turn * Math.PI) / 180;
      x += Math.cos(radians);
      y -= Math.sin(radians);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      if (draws) {
        stroke!.points.push({ x, y });
        lines++;
      } else stroke = null;
      open.at(-1)?.push({ x, y });
    } else if (symbol === TURTLE.right) turn -= angle;
    else if (symbol === TURTLE.left) turn += angle;
    else if (symbol === TURTLE.around) turn += 180;
    else if (symbol === TURTLE.save) {
      saved.push([x, y, turn]);
      stroke = null;
    } else if (symbol === TURTLE.restore) {
      const back = saved.pop();
      if (back) [x, y, turn] = back;
      stroke = null;
    } else if (symbol === TURTLE.open) open.push([{ x, y }]);
    else if (symbol === TURTLE.close) {
      const area = open.pop();
      if (area && area.length > 2) areas.push(area);
    }
  }
  const scale = SIDE / Math.max(right - left, bottom - top, 1);
  const sized = (point: Point): Point => ({ x: point.x * scale, y: point.y * scale });
  return {
    strokes: strokes.map(({ points, depth }) => ({ depth, points: points.map(sized) })),
    areas: areas.map((area) => area.map(sized)),
    lines,
    box: {
      x: left * scale,
      y: top * scale,
      width: (right - left) * scale,
      height: (bottom - top) * scale,
    },
  };
}

/** Branches get thinner and lighter, down to a point. */
export const lookAt = (depth: number, width: number) => ({
  width: round(Math.max(width * 0.45, width * 0.86 ** depth)),
  ink: round(Math.max(0.5, 1 - depth * 0.08)),
});

export const AREA_INK = 0.3;

export function drawingOf(doc: LSystemDoc): Turtle & Grown {
  const grown = grow(readLSystem(doc), doc.rounds, doc.seed);
  return { ...grown, ...walk(grown.word, doc) };
}

/** Null when nothing is drawn. */
export function lSystemPicture(doc: LSystemDoc): Picture | null {
  const { strokes, areas, box } = drawingOf(doc);
  if (!strokes.length && !areas.length) return null;
  const line = (points: Point[]) => ({
    is: "line" as const,
    from: points[0],
    parts: points.slice(1).map((point) => [point]),
  });
  const marks: Mark[] = [
    ...areas.map((area) => ({
      ...line(area),
      width: 0,
      filled: true,
      ink: AREA_INK,
    })),
    ...strokes.map(({ points, depth }) => ({
      ...line(points),
      ...lookAt(depth, doc.width),
    })),
  ];
  return { box: padded(box, 12 + doc.width), marks };
}

/** With more lines than this, LaTeX takes long or runs out of memory. */
export const MOST_TEX_LINES = 3_000;

/** The drawing as a tikzpicture 8 cm large; null when it has too many lines, or none. */
export function lSystemTikz(doc: LSystemDoc): string | null {
  const { strokes, areas, lines } = drawingOf(doc);
  if ((!lines && !areas.length) || lines > MOST_TEX_LINES) return null;
  const cm = (units: number) => round((units / SIDE) * 8, 3);
  const path = (points: Point[]) =>
    points.map(({ x, y }) => `(${cm(x)}, ${cm(-y)})`).join(" -- ");
  const wrapped = (text: string) => text.replace(/((?:\S+ ){18})/g, "$1\n    ");
  return [
    "\\begin{tikzpicture}[line cap=round, line join=round]",
    ...areas.map((area) =>
      wrapped(`  \\fill[black!${AREA_INK * 100}] ${path(area)} -- cycle;`),
    ),
    ...strokes.map(({ points, depth }) => {
      const look = lookAt(depth, doc.width);
      return wrapped(
        `  \\draw[black!${Math.round(look.ink * 100)}, line width=${round(look.width * 0.35, 2)}pt] ${path(points)};`,
      );
    }),
    "\\end{tikzpicture}",
  ].join("\n");
}
