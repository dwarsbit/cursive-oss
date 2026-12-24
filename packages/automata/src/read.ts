import {
  emptyLSystem,
  GRAMMAR_CONVERSIONS,
  MOST_ROUNDS,
  newId,
  PARSERS,
  type ConversionDoc,
  type Doc,
  type FaDoc,
  type GrammarConversion,
  type GrammarDoc,
  type LSystemDoc,
  type Move,
  type State,
  type TapeAction,
} from "./model.js";

/**
 * A document from outside: a link someone sent, or what an older version kept in the browser.
 * Everything is checked, and what doesn't fit is left out or makes the whole of it null.
 */
export function readDoc(value: unknown): Doc | null {
  if (!isRecord(value)) return null;
  const base = { id: newId(), name: line(value.name, 120) };
  if (value.kind === "conversion") return readConversion(value, base);
  if (value.kind === "grammar") return readGrammarDoc(value, base);
  if (value.kind === "lsystem") return readLSystemDoc(value, base);
  if (value.kind !== "fa" && value.kind !== "pda" && value.kind !== "tm") return null;
  return readAutomaton(value, base);
}

type Fields = Record<string, unknown>;
type Base = { id: string; name: string };

const isRecord = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const list = (value: unknown, most: number): unknown[] =>
  Array.isArray(value) ? value.slice(0, most) : [];

const string = (value: unknown, most: number): string =>
  typeof value === "string" ? value.slice(0, most) : "";

/** Text on one line. */
const line = (value: unknown, most: number): string =>
  string(value, most).replace(/[\p{Cc}\u2028\u2029]/gu, " ");

const between = (value: unknown, least: number, most: number, otherwise: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(most, Math.max(least, value))
    : otherwise;

const symbol = (value: unknown): string => [...line(value, 4)][0] ?? "";

const FAR = 20_000;

function readAutomaton(value: Fields, base: Base) {
  const ids = new Set<string>();
  const states = list(value.states, 1_000).flatMap((state): State[] => {
    if (!isRecord(state)) return [];
    const id = string(state.id, 40);
    if (!id || id.includes(">") || ids.has(id)) return [];
    ids.add(id);
    return [
      {
        id,
        name: line(state.name, 40),
        x: between(state.x, -FAR, FAR, 0),
        y: between(state.y, -FAR, FAR, 0),
        ...(state.accept === true ? { accept: true } : {}),
        ...(state.note ? { note: line(state.note, 400) } : {}),
      },
    ];
  });
  const transitions = list(value.transitions, 5_000).flatMap((t) => {
    if (!isRecord(t)) return [];
    const [from, to] = [string(t.from, 40), string(t.to, 40)];
    return ids.has(from) && ids.has(to) ? [{ from, to, own: t }] : [];
  });
  const start = string(value.start, 40);
  const drawn = {
    ...base,
    states,
    start: ids.has(start) ? start : null,
    words: list(value.words, 200).map((word) => line(word, 1_000)),
    bends: Object.fromEntries(
      Object.entries(isRecord(value.bends) ? value.bends : {})
        .filter(([key]) => key.split(">").every((id) => ids.has(id)))
        .map(([key, bend]) => [key, between(bend, -2_000, 2_000, 0)]),
    ),
  };
  if (value.kind === "pda")
    return {
      ...drawn,
      kind: "pda" as const,
      acceptBy: value.acceptBy === "stack" ? ("stack" as const) : ("state" as const),
      transitions: transitions.map(({ from, to, own }) => ({
        from,
        to,
        read: symbol(own.read),
        pop: line(own.pop, 40),
        push: line(own.push, 40),
      })),
    };
  if (value.kind === "tm") {
    const tapes = Math.round(between(value.tapes, 1, 5, 1));
    return {
      ...drawn,
      kind: "tm" as const,
      tapes,
      transitions: transitions.map(({ from, to, own }) => ({
        from,
        to,
        tapes: Array.from({ length: tapes }, (_, i) => action(list(own.tapes, 5)[i])),
      })),
    };
  }
  return {
    ...drawn,
    kind: "fa" as const,
    transitions: transitions.map(({ from, to, own }) => ({
      from,
      to,
      read: symbol(own.read),
    })),
  };
}

function action(value: unknown): TapeAction {
  const own = isRecord(value) ? value : {};
  const read = line(own.read, 4);
  const move = own.move;
  return {
    read:
      read.length > 1 && read.startsWith("!")
        ? `!${symbol(read.slice(1))}`
        : tapeCell(read),
    write: tapeCell(own.write),
    move: (move === "L" || move === "R" ? move : "S") as Move,
  };
}

const tapeCell = (value: unknown) => symbol(value) || "□";

/** Text on several lines, without the characters that don't show. */
const lines = (value: unknown, most: number): string =>
  string(value, most).replace(/[^\P{Cc}\n\t]/gu, "");

function readGrammarDoc(value: Fields, base: Base): GrammarDoc {
  const words = list(value.words, 200).map((word) => line(word, 1_000));
  const picked = value.picked;
  return {
    ...base,
    kind: "grammar",
    text: lines(value.text, 20_000),
    split:
      value.split === "characters" || value.split === "spaces" ? value.split : "auto",
    words,
    parser: PARSERS.find((parser) => parser === value.parser) ?? "ll",
    picked:
      typeof picked === "number" && Number.isInteger(picked) && picked in words
        ? picked
        : null,
  };
}

function readLSystemDoc(value: Fields, base: Base): LSystemDoc {
  const usual = emptyLSystem(base.name);
  return {
    ...base,
    kind: "lsystem",
    start: line(value.start, 2_000),
    text: lines(value.text, 20_000),
    rounds: Math.round(between(value.rounds, 0, MOST_ROUNDS, usual.rounds)),
    angle: between(value.angle, 0, 360, usual.angle),
    heading: between(value.heading, 0, 360, usual.heading),
    width: between(value.width, 0.25, 8, usual.width),
    seed: Math.round(between(value.seed, 0, 1_000_000, usual.seed)),
  };
}

function readConversion(value: Fields, base: Base): ConversionDoc | null {
  const step = Math.round(between(value.step, 0, 100_000, 0));
  if (value.to === "nfa")
    return {
      ...base,
      kind: "conversion",
      to: "nfa",
      source: line(value.source, 500),
      step,
    };
  const own = GRAMMAR_CONVERSIONS.find((to) => to === value.to);
  if (own || value.to === "grammar") {
    const source = readDoc(value.source);
    const shared = { ...base, kind: "conversion" as const, step };
    if (own)
      return source?.kind === "grammar"
        ? { ...shared, to: own satisfies GrammarConversion, source }
        : null;
    return source?.kind === "fa" || source?.kind === "pda"
      ? { ...shared, to: "grammar", source }
      : null;
  }
  if (value.to !== "dfa" && value.to !== "minimal" && value.to !== "expression")
    return null;
  const source = readDoc(value.source);
  if (source?.kind !== "fa") return null;
  const practice = value.practice === undefined ? null : readDoc(value.practice);
  return {
    ...base,
    kind: "conversion",
    to: value.to,
    source,
    step,
    ...(practice?.kind === "fa" ? { practice: practice as FaDoc } : {}),
  };
}
