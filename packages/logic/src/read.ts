import { tidyDepths } from "./edit.js";
import {
  newId,
  RULES,
  type Doc,
  type Line,
  type Look,
  type Practice,
  type ProofDoc,
  type RuleId,
  type TableDoc,
} from "./model.js";
import type { World } from "./models.js";

type Fields = Record<string, unknown>;

const isRecord = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const list = (value: unknown, most: number): unknown[] =>
  Array.isArray(value) ? value.slice(0, most) : [];

/** Text on one line. */
const line = (value: unknown, most: number): string =>
  typeof value === "string"
    ? value.slice(0, most).replace(/[\p{Cc}\u2028\u2029]/gu, " ")
    : "";

const whole = (value: unknown, least: number, most: number, otherwise: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.round(Math.min(most, Math.max(least, value)))
    : otherwise;

const oneOf = <T extends string>(value: unknown, all: readonly T[]): T | undefined =>
  all.find((own) => own === value);

/** Entries of a record, without keys that mean something to JavaScript. */
const entries = (value: unknown, most: number): Array<[string, unknown]> =>
  isRecord(value)
    ? Object.entries(value)
        .filter(([key]) => key !== "__proto__")
        .slice(0, most)
    : [];

/** Longer formulas than this are nobody's homework, and slow to read on every key. */
const LONGEST = 400;
const MOST_LINES = 400;

/**
 * A document from outside: a file, a link someone sent, or what an older version kept in the
 * browser. Everything is checked, and what doesn't fit is left out or makes the whole of it null.
 */
export function readDoc(value: unknown): Doc | null {
  if (!isRecord(value)) return null;
  const premises = list(value.premises, 30).map((own) => line(own, LONGEST));
  const base = {
    id: newId(),
    name: line(value.name, 120),
    premises: premises.length ? premises : [""],
    conclusion: line(value.conclusion, LONGEST),
    letters: Object.fromEntries(
      entries(value.letters, 60).map(([key, own]) => [line(key, 20), line(own, 200)]),
    ),
    look: readLook(value.look),
  };
  if (value.kind === "table") {
    const practice = readPractice(value.practice);
    return {
      ...base,
      kind: "table",
      mode: oneOf(value.mode, ["argument", "formula", "compare"]) ?? "argument",
      ...(practice ? { practice } : {}),
    } satisfies TableDoc;
  }
  if (value.kind !== "proof") return null;
  const world = readWorld(value.world);
  const rules = isRecord(value.rules) ? value.rules : {};
  return {
    ...base,
    kind: "proof",
    lines: tidyDepths(
      list(value.lines, MOST_LINES)
        .filter(isRecord)
        .map((own): Line => ({
          depth: whole(own.depth, 0, 40, 0),
          text: line(own.text, LONGEST),
          rule: line(own.rule, 40),
          cites: line(own.cites, 80),
        })),
    ),
    view: oneOf(value.view, ["lines", "tree"]) ?? "lines",
    rules: {
      off: RULES.filter((id) => list(rules.off, 100).includes(id)),
      names: Object.fromEntries(
        entries(rules.names, 100).flatMap(([key, own]) => {
          const id: RuleId | undefined = oneOf(key, RULES);
          const name = line(own, 20).trim();
          return id && name ? [[id, name]] : [];
        }),
      ),
    },
    ...(world ? { world } : {}),
  } satisfies ProofDoc;
}

function readLook(value: unknown): Look {
  const own = isRecord(value) ? value : {};
  const look: Look = {
    not: oneOf(own.not, ["¬", "~"]),
    and: oneOf(own.and, ["∧", "&"]),
    if: oneOf(own.if, ["→", "⊃"]),
    iff: oneOf(own.iff, ["↔", "≡"]),
    values: oneOf(own.values, ["TF", "10", "⊤⊥"]),
    ...(own.main === true ? { main: true } : {}),
  };
  return Object.fromEntries(
    Object.entries(look).filter(([, own]) => own !== undefined),
  ) as Look;
}

function readPractice(value: unknown): Practice | null {
  if (!isRecord(value)) return null;
  return {
    answers: Object.fromEntries(
      entries(value.answers, 5_000).flatMap(([key, own]) =>
        typeof own === "boolean" ? [[key.slice(0, LONGEST + 10), own]] : [],
      ),
    ),
    marks: value.marks !== false,
    between: value.between !== false,
  };
}

/** The most things in a world someone makes. */
export const MOST_THINGS = 6;

function readWorld(value: unknown): World | null {
  if (!isRecord(value)) return null;
  const size = whole(value.size, 1, MOST_THINGS, 1);
  const thing = (own: unknown) =>
    typeof own === "number" && Number.isInteger(own) && own >= 0 && own < size;
  return {
    size,
    names: Object.fromEntries(
      entries(value.names, 60).flatMap(([key, own]) =>
        thing(own) ? [[line(key, 20), own as number]] : [],
      ),
    ),
    holds: Object.fromEntries(
      entries(value.holds, 60).map(([key, own]) => {
        const places = Number(/\/(\d)$/.exec(key)?.[1] ?? 0);
        return [
          line(key, 24),
          list(own, 2_000).filter(
            (one): one is number[] =>
              Array.isArray(one) && one.length === places && one.every(thing),
          ),
        ];
      }),
    ),
  };
}
