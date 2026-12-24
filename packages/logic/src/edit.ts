import {
  endOf,
  fullLines,
  premisesOf,
  readCites,
  scopesOf,
  writeCite,
} from "./check.js";
import type { Line, ProofDoc } from "./model.js";

/** A changed proof, and the line to go on with, counted from 0 with the premises. */
export interface Edit {
  doc: ProofDoc;
  at: number;
}

type Moved = Line & { /** Where the line was; missing for a new one. */ was?: number };

const blank = (depth: number, rule = ""): Moved => ({
  depth,
  text: "",
  rule,
  cites: "",
});

const marked = (doc: ProofDoc): Moved[] => {
  const first = premisesOf(doc).length;
  return doc.lines.map((line, i) => ({ ...line, was: first + i }));
};

/**
 * Puts lines in the place of the old ones, and changes the numbers they cite along. What cited a
 * line that is gone gets a question mark.
 */
function put(
  doc: ProofDoc,
  moved: readonly Moved[],
  premises = doc.premises,
): ProofDoc {
  const before = fullLines(doc);
  const old = scopesOf(before);
  const oldFirst = premisesOf(doc).length;
  const first = premisesOf({ premises }).length;
  const place = new Map<number, number>();
  // Premises keep their order from the top; one that is added or removed is the last.
  for (let i = 0; i < Math.min(oldFirst, first); i++) place.set(i, i);
  moved.forEach(({ was }, i) => was !== undefined && place.set(was, first + i));
  const next: ProofDoc = {
    ...doc,
    premises,
    lines: moved.map(({ depth, text, rule, cites }) => ({ depth, text, rule, cites })),
  };
  const now = scopesOf(fullLines(next));
  const number = (own: number | undefined) => (own === undefined ? "?" : `${own + 1}`);
  const lines = next.lines.map((line) => {
    if (!line.cites) return line;
    const cites = readCites(line.cites);
    if ("unreadable" in cites) return line;
    const text = cites
      .map((cite) => {
        if ("line" in cite)
          return cite.line > before.length
            ? writeCite(cite)
            : number(place.get(cite.line - 1));
        if (cite.to > before.length) return writeCite(cite);
        const from = place.get(cite.from - 1);
        // A subproof that got longer or shorter is still cited as a whole.
        const whole =
          before[cite.from - 1]?.rule === "AS" &&
          endOf(old, cite.from - 1) === cite.to - 1;
        const to =
          whole && from !== undefined ? endOf(now, from) : place.get(cite.to - 1);
        return from === undefined ? "?" : `${number(from)}–${number(to)}`;
      })
      .join(", ");
    return text === line.cites ? line : { ...line, cites: text };
  });
  return { ...next, lines };
}

/** The depth a new line has after another, which is the premises' when there is none. */
const depthAt = (doc: ProofDoc, at: number) =>
  doc.lines[at - premisesOf(doc).length]?.depth ?? 0;

function insert(doc: ProofDoc, after: number, line: Moved): Edit {
  const first = premisesOf(doc).length;
  const lines = marked(doc);
  const index = Math.min(lines.length, Math.max(0, after + 1 - first));
  lines.splice(index, 0, line);
  return { doc: put(doc, lines), at: first + index };
}

export const addLine = (doc: ProofDoc, after: number): Edit =>
  insert(doc, after, blank(depthAt(doc, after)));

const isBlank = (line: Line | undefined): boolean =>
  !!line && !line.text.trim() && !line.rule && !line.cites.trim();

function change(doc: ProofDoc, at: number, next: (line: Moved) => Moved): Edit {
  const first = premisesOf(doc).length;
  const lines = marked(doc).map((own, i) => (first + i === at ? next(own) : own));
  return { doc: put(doc, lines), at };
}

/** Starts a subproof under a line, or with that line when nothing is on it yet. */
export const assume = (doc: ProofDoc, after: number): Edit =>
  isBlank(doc.lines[after - premisesOf(doc).length])
    ? change(doc, after, (own) => ({ ...own, depth: own.depth + 1, rule: "AS" }))
    : insert(doc, after, blank(depthAt(doc, after) + 1, "AS"));

/** Ends the subproof a line is in: goes on after it, one level up. */
export function endSubproof(doc: ProofDoc, at: number): Edit | null {
  const scopes = scopesOf(fullLines(doc));
  const start = scopes[at]?.at(-1);
  if (start === undefined) return null;
  const end = endOf(scopes, start);
  // An empty last line comes along instead of staying behind.
  if (at === end && isBlank(doc.lines[at - premisesOf(doc).length]))
    return change(doc, at, (own) => ({ ...own, depth: own.depth - 1 }));
  return insert(doc, end, blank(depthAt(doc, start) - 1));
}

/** Removes a line. Without its assumption, what is left of a subproof moves one level up. */
export function removeLine(doc: ProofDoc, at: number): Edit | null {
  const first = premisesOf(doc).length;
  const line = doc.lines[at - first];
  if (!line) return null;
  const scopes = scopesOf(fullLines(doc));
  const lines = marked(doc).flatMap((own, i): Moved[] => {
    if (i === at - first) return [];
    const inside = line.rule === "AS" && scopes[first + i].includes(at);
    return [inside ? { ...own, depth: own.depth - 1 } : own];
  });
  return { doc: put(doc, tidyDepths(lines)), at: Math.max(0, at - 1) };
}

export function changeLine(doc: ProofDoc, at: number, change: Partial<Line>): ProofDoc {
  const index = at - premisesOf(doc).length;
  return {
    ...doc,
    lines: doc.lines.map((line, i) => (i === index ? { ...line, ...change } : line)),
  };
}

/** Changes the premises; the numbers in the lines go along. */
export const setPremises = (doc: ProofDoc, premises: string[]): ProofDoc =>
  put(doc, marked(doc), premises);

/** A line can be at most as deep as the one above it, and one deeper as an assumption. */
export function tidyDepths<T extends Line>(lines: readonly T[]): T[] {
  let above = 0;
  return lines.map((line) => {
    const depth =
      line.rule === "AS"
        ? Math.min(Math.max(1, line.depth), above + 1)
        : Math.min(Math.max(0, line.depth), above);
    above = depth;
    return depth === line.depth ? line : { ...line, depth };
  });
}
