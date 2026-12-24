import { writeRule, type Rules } from "./grammar.js";
import { arrange } from "./layout.js";
import { readLSystem, TURTLE } from "./lsystem.js";
import {
  BLANK,
  emptyGrammar,
  emptyLSystem,
  EPSILON,
  newId,
  symbols,
  type AutomatonDoc,
  type FaDoc,
  type FaTransition,
  type GrammarDoc,
  type LSystemDoc,
  type Move,
  type PdaDoc,
  type PdaTransition,
  type State,
  type TmDoc,
} from "./model.js";

/** Why a file can't be opened. */
export class JflapError extends Error {
  override name = "JflapError";
  constructor(
    /** Not JFLAP's format, a kind we don't have, or a machine built of other machines. */
    readonly why: "format" | "kind" | "blocks",
    /** The kind JFLAP calls it. */
    readonly kind = "",
  ) {
    super(why);
  }
}

/** What a .jff file holds: a document, or a regular expression. */
export type JflapFile =
  AutomatonDoc | GrammarDoc | LSystemDoc | { kind: "expression"; expression: string };

const children = (parent: Element, tag: string) =>
  [...parent.children].filter((child) => child.tagName === tag);
const child = (parent: Element, tag: string) => children(parent, tag)[0];
const textOf = (parent: Element, tag: string) => child(parent, tag)?.textContent ?? "";

const number = (text: string) => {
  const value = Number(text);
  return Number.isFinite(value) ? value : 0;
};

/** The most a file can hold for the app to stay quick. */
const MOST = 2_000;

/** Reads a file saved by JFLAP 4 to 7. */
export function readJflap(file: string, name: string): JflapFile {
  const xml = new DOMParser().parseFromString(file, "text/xml");
  const root = xml.documentElement;
  if (root?.tagName !== "structure") throw new JflapError("format");
  const type = textOf(root, "type").trim();
  if (type === "re")
    return {
      kind: "expression",
      // JFLAP writes ! for the empty word, and + only for "or".
      expression: textOf(root, "expression")
        .replaceAll("!", EPSILON)
        .replaceAll("+", "|"),
    };
  if (type === "grammar") return readProductions(root, name);
  if (type === "lsystem") return readJflapLSystem(root, name);
  if (type !== "fa" && type !== "pda" && type !== "turing")
    throw new JflapError(type ? "kind" : "format", type);

  // JFLAP 4 has the states right in <structure>, later versions in <automaton>.
  const machine = child(root, "automaton") ?? root;
  const elements = [...children(machine, "state"), ...children(machine, "block")];
  const moves = children(machine, "transition");
  if (elements.length > MOST || moves.length > MOST * 5) throw new JflapError("format");
  // JFLAP 7 writes every state of a Turing machine as a block with a machine of its own, which
  // is empty unless someone built one.
  for (const block of children(machine, "block")) {
    const own = textOf(block, "tag").trim();
    if (own && [...machine.children].some((el) => el.tagName === own && hasStates(el)))
      throw new JflapError("blocks");
  }

  const ids = new Map<string, string>();
  let start: string | null = null;
  let placed = true;
  const states = elements.map((element, i): State => {
    const id = `s${i}`;
    ids.set(element.getAttribute("id") ?? String(i), id);
    if (child(element, "initial")) start ??= id;
    if (!child(element, "x")) placed = false;
    return {
      id,
      name: element.getAttribute("name") || `q${element.getAttribute("id") ?? i}`,
      x: number(textOf(element, "x")),
      y: number(textOf(element, "y")),
      ...(child(element, "final") ? { accept: true } : {}),
      ...(textOf(element, "label") ? { note: textOf(element, "label") } : {}),
    };
  });
  const base = { id: newId(), name, states, start, words: [] };
  const ends = (element: Element) => ({
    from: ids.get(textOf(element, "from").trim()) ?? "",
    to: ids.get(textOf(element, "to").trim()) ?? "",
  });
  const known = <T extends { from: string; to: string }>(t: T) => t.from && t.to;

  let doc: AutomatonDoc;
  if (type === "turing") {
    const tapes = Math.min(5, Math.max(1, number(textOf(root, "tapes")) || 1));
    const cell = (text: string) =>
      text === "" ? BLANK : text.startsWith("!") ? text.slice(0, 2) : symbols(text)[0];
    doc = {
      ...base,
      kind: "tm",
      tapes,
      transitions: moves
        .map((element) => ({
          ...ends(element),
          tapes: Array.from({ length: tapes }, (_, i) => {
            const own = (tag: string) =>
              children(element, tag).find(
                (el) => (el.getAttribute("tape") ?? "1") === String(i + 1),
              )?.textContent ?? "";
            const move = own("move").trim();
            return {
              read: cell(own("read")),
              write: cell(own("write")),
              move: (move === "L" || move === "R" ? move : "S") as Move,
            };
          }),
        }))
        .filter(known),
    } satisfies TmDoc;
  } else {
    const transitions = moves
      .map((element) => ({
        ...ends(element),
        read: textOf(element, "read"),
        pop: textOf(element, "pop"),
        push: textOf(element, "push"),
      }))
      .filter(known);
    const split = splitWords(states, transitions);
    doc =
      type === "pda"
        ? ({ ...base, ...split, kind: "pda", acceptBy: "state" } satisfies PdaDoc)
        : ({
            ...base,
            states: split.states,
            kind: "fa",
            transitions: split.transitions.map(({ from, to, read }) => ({
              from,
              to,
              read,
            })),
          } satisfies FaDoc);
  }
  return placed ? doc : arrange(doc);
}

/** In a JFLAP grammar every character is a symbol, and the capitals are the variables. */
function readProductions(root: Element, name: string): GrammarDoc {
  const productions = children(root, "production");
  if (productions.length > MOST) throw new JflapError("format");
  const rules = productions.map((element) => ({
    left: symbols(textOf(element, "left").replace(/\s/g, "")),
    right: symbols(textOf(element, "right").replace(/\s/g, "")),
  }));
  const variables = new Set(
    rules.flatMap(({ left, right }) =>
      [...left, ...right].filter((symbol) => /\p{Lu}/u.test(symbol)),
    ),
  );
  const text = rules.map((rule) => writeRule(rule, { variables }, false)).join("\n");
  return { ...emptyGrammar(name, text), split: "characters" };
}

/** JFLAP's sign for turning around; it has no sign that draws but g. */
const JFLAP_AROUND = "%";

/** In a JFLAP L-system spaces separate the symbols, so one can be longer than a character. */
function readJflapLSystem(root: Element, name: string): LSystemDoc {
  const productions = children(root, "production");
  if (productions.length > MOST) throw new JflapError("format");
  const cut = (text: string) => text.trim().split(/\s+/).filter(Boolean);
  const start = cut(textOf(root, "axiom"));
  const rules = productions.flatMap((element) =>
    // One left side can have several right sides, which are as likely.
    children(element, "right").map((right) => ({
      left: cut(textOf(element, "left")),
      right: cut(right.textContent ?? ""),
    })),
  );
  const all = [...start, ...rules.flatMap(({ left, right }) => [...left, ...right])];
  const long = [...new Set(all)].filter((s) => symbols(s).length > 1);
  // F, G and | do nothing in JFLAP and something here, < and > are for a rule's context.
  const own = [...new Set(all)].filter((s) => /^[FG|<>ελ]$/u.test(s));
  const letters = [
    ..."ABCDEHIJKLMNOPQRSTUVWXYZabcdehijklmnopqrstuvwxyzαβγδζηθικμνξπρστυφχψω",
  ].filter((letter) => !all.includes(letter));
  const names = new Map([JFLAP_AROUND, "g"].map((s) => [s, s === "g" ? "F" : "|"]));
  for (const symbol of [...long, ...own]) {
    const letter = letters.shift();
    if (!letter) throw new JflapError("format");
    names.set(symbol, letter);
  }
  const side = (own: readonly string[]) => own.map((s) => names.get(s) ?? s).join("");
  const values = new Map(
    children(root, "parameter").map((element) => [
      textOf(element, "name").trim(),
      Number(textOf(element, "value")),
    ]),
  );
  const value = (key: string, otherwise: number) => {
    const found = values.get(key);
    return found !== undefined && Number.isFinite(found) ? found : otherwise;
  };
  const text = rules
    // A left side of several symbols has its context in it, which JFLAP marks elsewhere.
    .filter(({ left }) => left.length === 1)
    .map(({ left, right }) => `${side(left)} → ${side(right)}`)
    .join("\n");
  return {
    ...emptyLSystem(name, side(start), text),
    angle: Math.min(360, Math.abs(value("angle", 15))),
    width: Math.min(8, Math.max(0.25, value("lineWidth", 1))),
  };
}

/**
 * An L-system as a file JFLAP opens; null for what it can't say: two symbols that draw, a rule
 * with a context, or one with a chance of its own.
 */
export function writeJflapLSystem(doc: LSystemDoc): string | null {
  const { start, rules, problems } = readLSystem(doc);
  const all = new Set([...start, ...rules.flatMap((r) => [r.symbol, ...r.right])]);
  const draws = [...TURTLE.draw].filter((symbol) => all.has(symbol));
  if (
    !start.length ||
    problems.length ||
    draws.length > 1 ||
    all.has(JFLAP_AROUND) ||
    rules.some((r) => r.before.length || r.after.length || r.chance !== null)
  )
    return null;
  const side = (own: readonly string[]) =>
    own
      .map((s) => (s === draws[0] ? "g" : s === TURTLE.around ? JFLAP_AROUND : s))
      .join(" ");
  const parameter = (key: string, value: number) => [
    "<parameter>",
    `  ${tag("name", key)}`,
    `  ${tag("value", String(value))}`,
    "</parameter>",
  ];
  const sides = new Map<string, string[]>();
  for (const { symbol, right } of rules)
    sides.set(symbol, [...(sides.get(symbol) ?? []), side(right)]);
  return structure([
    tag("type", "lsystem"),
    tag("axiom", side(start)),
    ...[...sides].flatMap(([symbol, rights]) => [
      "<production>",
      `  ${tag("left", side([symbol]))}`,
      ...rights.map((right) => `  ${tag("right", right)}`),
      "</production>",
    ]),
    ...parameter("angle", doc.angle),
    ...parameter("lineWidth", doc.width),
  ]);
}

/** A grammar as a file JFLAP opens; null when a terminal is longer than a character. */
export function writeJflapGrammar(grammar: Rules): string | null {
  const { rules, variables } = grammar;
  const terminals = rules.flatMap(({ left, right }) =>
    [...left, ...right].filter((symbol) => !variables.has(symbol)),
  );
  if (terminals.some((s) => symbols(s).length > 1 || /\p{Lu}/u.test(s))) return null;
  // JFLAP knows a variable by its capital letter.
  const fits = (s: string) => /^[A-Z]$/.test(s);
  const free = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i)).filter(
    (letter) => !variables.has(letter),
  );
  const names = new Map(
    [...variables].map((variable) => [
      variable,
      fits(variable) ? variable : free.shift(),
    ]),
  );
  if ([...names.values()].includes(undefined)) return null;
  const side = (own: readonly string[]) =>
    own.map((symbol) => names.get(symbol) ?? symbol).join("");
  // Its first rule is the one for the start.
  const first = rules.filter(({ left }) => left.includes(grammar.start));
  const rest = rules.filter((rule) => !first.includes(rule));
  return structure([
    tag("type", "grammar"),
    ...[...first, ...rest].flatMap(({ left, right }) => [
      "<production>",
      `  ${tag("left", side(left))}`,
      `  ${tag("right", side(right))}`,
      "</production>",
    ]),
  ]);
}

const hasStates = (element: Element) =>
  [...element.children].some(
    ({ tagName }) => tagName === "state" || tagName === "block",
  );

/** The symbols of a label: `[a-c]` is each of a, b and c, as in JFLAP. */
export function readRange(read: string): string[] | null {
  const [, first, last] = /^\[(\w)-(\w)\]$/.exec(read) ?? [];
  if (!first || first > last) return null;
  const from = first.charCodeAt(0);
  return Array.from({ length: last.charCodeAt(0) - from + 1 }, (_, i) =>
    String.fromCharCode(from + i),
  );
}

/** JFLAP lets an arrow read several symbols at once; here each gets a state in between. */
function splitWords(states: State[], transitions: PdaTransition[]) {
  const all = [...states];
  const out: PdaTransition[] = [];
  const byId = new Map(states.map((state) => [state.id, state]));
  const names = new Set(states.map((state) => state.name));
  let name = 0;
  for (const t of transitions) {
    const range = readRange(t.read);
    if (range) {
      out.push(...range.map((read) => ({ ...t, read })));
      continue;
    }
    const word = symbols(t.read);
    let from = t.from;
    word.slice(0, -1).forEach((read, i) => {
      while (names.has(`q${name}`)) name++;
      names.add(`q${name}`);
      const [a, b] = [byId.get(t.from)!, byId.get(t.to)!];
      const part = (i + 1) / word.length;
      const id = `s${all.length}`;
      all.push({
        id,
        name: `q${name}`,
        x: a.x + (b.x - a.x) * part,
        y: a.y + (b.y - a.y) * part + (a === b ? 90 : 0),
      });
      out.push({
        from,
        to: id,
        read,
        pop: i === 0 ? t.pop : "",
        push: i === 0 ? t.push : "",
      });
      from = id;
    });
    out.push(
      word.length > 1
        ? { from, to: t.to, read: word.at(-1)!, pop: "", push: "" }
        : { ...t, read: word[0] ?? "" },
    );
  }
  return { states: all, transitions: out };
}

const escape = (text: string) =>
  text.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
const attribute = (text: string) => escape(text).replaceAll('"', "&quot;");
const tag = (name: string, text: string, attributes = "") =>
  text ? `<${name}${attributes}>${escape(text)}</${name}>` : `<${name}${attributes}/>`;

export const structure = (lines: readonly string[]): string =>
  [
    '<?xml version="1.0" encoding="UTF-8" standalone="no"?>',
    "<structure>",
    ...lines.map((line) => `  ${line}`),
    "</structure>",
    "",
  ].join("\n");

/** An automaton as a file JFLAP 7 opens. */
export function writeJflap(doc: AutomatonDoc): string {
  const number = new Map(doc.states.map((state, i) => [state.id, String(i)]));
  const cell = (symbol: string) => (symbol === BLANK ? "" : symbol);
  const lines = [
    tag("type", doc.kind === "tm" ? "turing" : doc.kind),
    ...(doc.kind === "tm" && doc.tapes > 1 ? [tag("tapes", String(doc.tapes))] : []),
    "<automaton>",
    ...doc.states.flatMap((state) => [
      `  <state id="${number.get(state.id)}" name="${attribute(state.name)}">`,
      `    ${tag("x", state.x.toFixed(1))}`,
      `    ${tag("y", state.y.toFixed(1))}`,
      ...(state.note ? [`    ${tag("label", state.note)}`] : []),
      ...(state.id === doc.start ? ["    <initial/>"] : []),
      ...(state.accept ? ["    <final/>"] : []),
      "  </state>",
    ]),
    ...(
      doc.transitions as Array<FaTransition | PdaTransition | TmDoc["transitions"][0]>
    )
      .map((t) => [
        "  <transition>",
        `    ${tag("from", number.get(t.from)!)}`,
        `    ${tag("to", number.get(t.to)!)}`,
        ...("tapes" in t
          ? t.tapes.flatMap(({ read, write, move }, i) => {
              const own = t.tapes.length > 1 ? ` tape="${i + 1}"` : "";
              return [
                `    ${tag("read", cell(read), own)}`,
                `    ${tag("write", cell(write), own)}`,
                `    ${tag("move", move, own)}`,
              ];
            })
          : [
              `    ${tag("read", t.read)}`,
              ...("pop" in t
                ? [`    ${tag("pop", t.pop)}`, `    ${tag("push", t.push)}`]
                : []),
            ]),
        "  </transition>",
      ])
      .flat(),
    "</automaton>",
  ];
  return structure(lines);
}

/** A regular expression as a file JFLAP opens: `|` becomes its +, and ε its !. */
export const writeJflapExpression = (expression: string): string =>
  structure([
    tag("type", "re"),
    tag("expression", expression.replaceAll("|", "+").replaceAll(EPSILON, "!")),
  ]);
