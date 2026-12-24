/**
 * The documents of Automata: what is drawn, kept in the browser and carried by a link.
 *
 * A symbol is one character. An empty `read`, `pop` or `push` is the empty word, shown as ε; a
 * Turing machine has BLANK instead, for a cell nothing was written in.
 */

export const EPSILON = "ε";
export const BLANK = "□";
/** What a pushdown automaton starts with on its stack. */
export const STACK_START = "Z";

export interface State {
  id: string;
  name: string;
  x: number;
  y: number;
  accept?: boolean;
  /** A line under the state, such as the states a DFA state stands for. */
  note?: string;
}

export interface FaTransition {
  from: string;
  to: string;
  read: string;
}

export interface PdaTransition extends FaTransition {
  /** Taken off the stack, its top first. */
  pop: string;
  /** Put on the stack; the first character ends on top. */
  push: string;
}

export type Move = "L" | "R" | "S";

export interface TapeAction {
  read: string;
  write: string;
  move: Move;
}

export interface TmTransition {
  from: string;
  to: string;
  /** One action for each tape. */
  tapes: TapeAction[];
}

interface Base {
  id: string;
  name: string;
}

interface Drawn extends Base {
  states: State[];
  start: string | null;
  /**
   * Arrows someone moved, by `edgeKey`: how far the middle is from the straight line, or for an
   * arrow back to its own state, the angle it sticks out at. The others are placed for you.
   */
  bends?: Record<string, number>;
  /** The words of the Test panel. */
  words: string[];
}

export interface FaDoc extends Drawn {
  kind: "fa";
  transitions: FaTransition[];
}

export interface PdaDoc extends Drawn {
  kind: "pda";
  transitions: PdaTransition[];
  /** What accepts a word: ending in an accepting state, or with nothing on the stack. */
  acceptBy: "state" | "stack";
}

export interface TmDoc extends Drawn {
  kind: "tm";
  transitions: TmTransition[];
  tapes: number;
}

export type AutomatonDoc = FaDoc | PdaDoc | TmDoc;

/** How a grammar's text is cut into symbols; `auto` looks for spaces between them. */
export type Split = "auto" | "characters" | "spaces";

export const PARSERS = ["ll", "slr", "cyk", "search"] as const;
export type Parser = (typeof PARSERS)[number];

export interface GrammarDoc extends Base {
  kind: "grammar";
  /** The rules as they are written, one on a line or with | between them. */
  text: string;
  split: Split;
  words: string[];
  parser: Parser;
  /** The word that is parsed on screen, by its place in `words`. */
  picked: number | null;
}

/** A word that grows by rewriting all of its symbols at once, and is drawn as a path. */
export interface LSystemDoc extends Base {
  kind: "lsystem";
  /** The word to begin with. */
  start: string;
  /** The rules as they are written, one on a line. */
  text: string;
  rounds: number;
  /** How far + and - turn, in degrees. */
  angle: number;
  /** Which way the drawing begins, in degrees: 0 is right and 90 is up. */
  heading: number;
  /** Of the lines, for a drawing of 640 by 640. */
  width: number;
  /** Which way chance goes, for rules with a chance. */
  seed: number;
}

/** From a finite automaton: to a DFA, to the smallest DFA, to an expression. */
export type FaConversion = "dfa" | "minimal" | "expression";

export const GRAMMAR_CONVERSIONS = [
  "clean",
  "normal",
  "recursion",
  "factor",
  "pda-ll",
  "pda-lr",
  "fa",
] as const;
/**
 * From a grammar: without empty, unit and useless rules, to Chomsky normal form, without left
 * recursion, factored on the left, to a pushdown automaton that works down or up, or to a
 * finite automaton.
 */
export type GrammarConversion = (typeof GRAMMAR_CONVERSIONS)[number];

interface Converting extends Base {
  kind: "conversion";
  /** The step on screen. */
  step: number;
}

export type ConversionDoc =
  | (Converting & {
      to: FaConversion;
      source: FaDoc;
      /** The reader's own attempt, with the steps hidden. */
      practice?: FaDoc;
    })
  /** From an expression. */
  | (Converting & { to: "nfa"; source: string; practice?: FaDoc })
  | (Converting & { to: "grammar"; source: FaDoc | PdaDoc; practice?: undefined })
  | (Converting & { to: GrammarConversion; source: GrammarDoc; practice?: undefined });

export type Doc = AutomatonDoc | GrammarDoc | LSystemDoc | ConversionDoc;
export type Kind = Doc["kind"];

export const isAutomaton = (doc: Doc): doc is AutomatonDoc =>
  doc.kind === "fa" || doc.kind === "pda" || doc.kind === "tm";

let last = 0;
/** An id for a new document, different from every other in the browser. */
export const newId = (): string =>
  `${Date.now().toString(36)}-${(++last).toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`;

export const edgeKey = (from: string, to: string): string => `${from}>${to}`;

/** The characters of a word. */
export const symbols = (word: string): string[] => [...word];

/** A state id and a name ("q3") that the automaton doesn't have yet. */
export function freshState(states: readonly State[]): { id: string; name: string } {
  const ids = new Set(states.map((state) => state.id));
  const names = new Set(states.map((state) => state.name));
  let id = states.length;
  while (ids.has(`s${id}`)) id++;
  let name = 0;
  while (names.has(`q${name}`)) name++;
  return { id: `s${id}`, name: `q${name}` };
}

/** A, B, … Z, A1, B1, …: names for the states a conversion makes. */
export function letterName(index: number): string {
  const letter = String.fromCharCode(65 + (index % 26));
  const round = Math.floor(index / 26);
  return round ? `${letter}${round}` : letter;
}

/** What the automaton reads, sorted, without the empty word. */
export function alphabet(doc: AutomatonDoc): string[] {
  const found = new Set<string>();
  if (doc.kind === "tm") {
    for (const { tapes } of doc.transitions)
      for (const { read, write } of tapes)
        for (const symbol of [read, write])
          if (symbol && symbol !== BLANK && symbol !== "~" && !symbol.startsWith("!"))
            found.add(symbol);
  } else {
    for (const { read } of doc.transitions) if (read) found.add(read);
  }
  return [...found].sort();
}

/** Without a state, and the arrows that touch it. */
export function removeState<D extends AutomatonDoc>(doc: D, id: string): D {
  return {
    ...doc,
    states: doc.states.filter((state) => state.id !== id),
    transitions: (doc.transitions as FaTransition[]).filter(
      (transition) => transition.from !== id && transition.to !== id,
    ),
    start: doc.start === id ? null : doc.start,
    bends: Object.fromEntries(
      Object.entries(doc.bends ?? {}).filter(([key]) => !key.split(">").includes(id)),
    ),
  } as D;
}

export function emptyAutomaton(kind: "fa" | "pda" | "tm", name: string): AutomatonDoc {
  const base = { id: newId(), name, states: [], start: null, words: [] };
  if (kind === "pda") return { ...base, kind, transitions: [], acceptBy: "state" };
  if (kind === "tm") return { ...base, kind, transitions: [], tapes: 1 };
  return { ...base, kind, transitions: [] };
}

export const MOST_ROUNDS = 20;

export const emptyLSystem = (name: string, start = "", text = ""): LSystemDoc => ({
  kind: "lsystem",
  id: newId(),
  name,
  start,
  text,
  rounds: 4,
  angle: 25,
  heading: 90,
  width: 1.5,
  seed: 1,
});

export const emptyGrammar = (
  name: string,
  text = "",
  words: string[] = [],
): GrammarDoc => ({
  kind: "grammar",
  id: newId(),
  name,
  text,
  split: "auto",
  words,
  parser: "ll",
  picked: null,
});

/** Past this a conversion or a run stops: a browser tab has to stay usable. */
export class TooLarge extends Error {
  override name = "TooLarge";
}
