import { t, tn } from "@scholarkit/i18n";
import {
  boundsOf,
  edgeKey,
  edgesOf,
  joinSymbols,
  minimize,
  NOWHERE,
  padded,
  placeEdges,
  readExpression,
  toDfa,
  toExpression,
  toNfa,
  writeExpression,
  type Arrow,
  type Box,
  type ConversionDoc,
  type Edge,
  type Expression,
  type Expressive,
  type FaDoc,
  type GrammarDoc,
  type PdaDoc,
  type State,
} from "@scholarkit/automata";
import type { Looks } from "../components/Drawing";
import { grammarPlan, toGrammarPlan } from "./grammar-conversion";
import { asExpression, asName, asWord } from "./math";
import { listed } from "./words";

/** An automaton as one step of a conversion shows it. */
export interface Sight {
  title?: string;
  states: readonly State[];
  edges: readonly Edge[];
  start: string | null;
  looks?: Looks;
  box?: Box;
}

/** The rules of a grammar as one step of a conversion shows them. */
export interface Listing {
  title: string;
  /** Whether a symbol can be longer than a character. */
  spaced: boolean;
  rules: Array<{ text: string; look?: "new" | "gone" | "hot" }>;
}

/** A small table beside the drawing. */
export interface Rows {
  head: string[];
  rows: Array<{ cells: string[]; hot?: boolean; quiet?: boolean; hotCell?: number }>;
}

export interface Page {
  left: Sight | Listing;
  right?: Sight | Listing;
  text: string;
  rows?: Rows;
  /** The button that takes the step. */
  next: string;
}

/** A conversion, step by step: `at` takes 0 to `length`, where it is done. */
export interface Plan {
  length: number;
  at: (step: number) => Page;
  /** What comes out: an automaton, a grammar or an expression. */
  result: FaDoc | PdaDoc | GrammarDoc | string;
}

const setOf = (names: readonly string[]) => asName(`{${names.join(", ")}}`);

const namesOf = (doc: Pick<FaDoc, "states">) => {
  const names = new Map(doc.states.map((state) => [state.id, state.name]));
  return (id: string) => names.get(id) ?? id;
};

/** The same, to fill in in a sentence. */
const saidOf = (doc: Pick<FaDoc, "states">) => {
  const name = namesOf(doc);
  return (id: string) => asName(name(id));
};

const whole = (doc: FaDoc): Pick<Sight, "states" | "edges" | "start"> => ({
  states: doc.states,
  edges: edgesOf(doc),
  start: doc.start,
});

const done = (words: string) => ({ next: "", text: words });

export function planOf(doc: ConversionDoc): Plan {
  switch (doc.to) {
    case "nfa":
      return nfaPlan(doc.source);
    case "dfa":
      return dfaPlan(doc.source);
    case "minimal":
      return minimalPlan(doc.source);
    case "expression":
      return expressionPlan(doc.source);
    case "grammar":
      return toGrammarPlan(doc.source);
    default:
      return grammarPlan(doc);
  }
}

function dfaPlan(source: FaDoc): Plan {
  const { dfa, sets, symbols, steps } = toDfa(source);
  const name = saidOf(source);
  const big = saidOf(dfa);
  const placed = new Map(edgesOf(dfa).map((edge) => [edge.key, edge]));
  const box = padded(boundsOf(dfa.states, [...placed.values()], dfa.start));
  const accepting = new Set(source.states.filter((s) => s.accept).map((s) => s.id));
  const members = (id: string) => setOf(sets[id].map(namesOf(source)));
  const all = whole(source);

  /** The DFA after a number of steps, with the next one dashed. */
  const grown = (count: number) => {
    const read = new Map<string, string[]>();
    const known = new Set(dfa.start === null ? [] : [dfa.start]);
    const ghosts = new Set<string>();
    const hot = new Set<string>();
    steps.slice(0, count + 1).forEach((step, i) => {
      if (step.to === null) return;
      const key = edgeKey(step.from, step.to);
      if (i === count) {
        if (!known.has(step.to)) ghosts.add(step.to);
        (read.has(key) ? hot : ghosts).add(key);
      }
      known.add(step.to);
      read.set(key, [...(read.get(key) ?? []), step.symbol]);
    });
    return {
      states: dfa.states.filter((state) => known.has(state.id)),
      edges: [...read].map(([key, own]) => ({
        ...placed.get(key)!,
        lines: [joinSymbols(own)],
      })),
      looks: { ghosts, hot },
    };
  };
  const table = (count: number): Rows => {
    const { states } = grown(count);
    const step = steps[count];
    return {
      head: [
        t("State"),
        ...symbols.map((symbol) => t("on {symbol}", { symbol: asWord(symbol) })),
      ],
      rows: states.map((state) => ({
        hot: state.id === step?.from,
        quiet: step?.isNew && step.to === state.id,
        cells: [
          `${big(state.id)} ${members(state.id)}`,
          ...symbols.map((symbol) => {
            const at = steps.findIndex(
              (s) => s.from === state.id && s.symbol === symbol,
            );
            if (at > count) return "?";
            const { to } = steps[at];
            return to === null ? "–" : big(to);
          }),
        ],
        ...(state.id === step?.from
          ? { hotCell: symbols.indexOf(step.symbol) + 1 }
          : {}),
      })),
    };
  };

  return {
    length: steps.length,
    result: dfa,
    at: (count) => {
      const left = { ...all, title: t("The automaton") };
      const { states, edges, looks } = grown(count);
      const right: Sight = {
        states,
        edges,
        start: dfa.start,
        box,
        title: t("Deterministic"),
        looks,
      };
      const step = steps[count];
      if (!step)
        return {
          left,
          right,
          rows: table(count),
          ...done(
            tn(
              dfa.states.length,
              "Done. The DFA has {count} state and accepts the same words.",
              "Done. The DFA has {count} states and accepts the same words.",
            ),
          ),
        };
      const { from, symbol, to, isNew, through, moves } = step;
      const goes = moves.map((move) =>
        move.to.length
          ? t("{state} goes to {targets}", {
              state: name(move.from),
              targets: listed(move.to.map(name)),
            })
          : t("{state} goes nowhere", { state: name(move.from) }),
      );
      const ends =
        to === null
          ? t("So there is no transition.")
          : isNew
            ? t("Together that is {set}, which is new: call it {name}.", {
                set: members(to),
                name: big(to),
              })
            : t("Together that is {set}, which is {name}.", {
                set: members(to),
                name: big(to),
              });
      const accept =
        isNew && to !== null ? sets[to].filter((id) => accepting.has(id)) : [];
      return {
        left: {
          ...left,
          looks: {
            on: new Set(sets[from]),
            hot: new Set(
              moves.flatMap((move) => move.to.map((end) => edgeKey(move.from, end))),
            ),
          },
        },
        right: { ...right, looks: { ...looks, on: new Set([from]) } },
        rows: table(count),
        text: [
          t("From {name}, which stands for {set}, on {symbol}: {moves}.", {
            name: big(from),
            set: members(from),
            symbol: asWord(symbol),
            moves: listed(goes),
          }),
          ...(through.length
            ? [
                t("From there, ε leads to {states}.", {
                  states: listed(through.map(name)),
                }),
              ]
            : []),
          ends,
          ...(accept.length && to !== null
            ? [
                t("It accepts, because of {states}.", {
                  states: listed(accept.map(name)),
                }),
              ]
            : []),
        ].join(" "),
        next:
          to === null
            ? t("Go on")
            : isNew
              ? t("Add this state")
              : t("Add this transition"),
      };
    },
  };
}

function minimalPlan(source: FaDoc): Plan {
  const { dfa, steps } = minimize(source);
  const name = saidOf(source);
  const all = whole(source);
  const names = (ids: readonly string[]) =>
    ids.map((id) => (id === NOWHERE ? t("nowhere") : name(id)));
  const groupsAt = (count: number) => steps[count - 1]?.groups ?? [];
  const withGroups = (groups: string[][], looks: Looks = {}): Sight => {
    const states = source.states.map((state) => {
      const at = groups.findIndex((group) => group.includes(state.id));
      return groups.length > 1 && at >= 0
        ? { ...state, note: t("group {number}", { number: at + 1 }) }
        : { ...state, note: undefined };
    });
    return { ...all, states, looks, title: t("The automaton") };
  };
  const table = (groups: string[][], hot?: string[]): Rows | undefined =>
    groups.length > 1
      ? {
          head: [t("Group"), t("States")],
          rows: groups.map((group, i) => ({
            cells: [String(i + 1), names(group).join(", ")],
            hot: group === hot,
          })),
        }
      : undefined;

  return {
    length: steps.length,
    result: dfa,
    at: (count) => {
      const groups = groupsAt(count);
      const step = steps[count];
      if (!step) {
        const before = source.states.length;
        const after = dfa.states.length;
        return {
          left: withGroups(groups),
          right: { ...whole(dfa), title: t("As small as possible") },
          rows: table(groups),
          ...done(
            before === after
              ? t(
                  "Done. Every group has one state, so this automaton was already as small as possible.",
                )
              : t(
                  "Done. No group falls apart any more, so each group becomes one state: {before} states became {after}.",
                  { before, after },
                ),
          ),
        };
      }
      if (step.why === "unreachable")
        return {
          left: withGroups([], { on: new Set(step.states) }),
          text: tn(
            step.states.length,
            "No word leads to {states}, so it can go.",
            "No word leads to {states}, so they can go.",
            { states: listed(names(step.states)) },
          ),
          next: t("Leave them out"),
        };
      if (step.why === "accept") {
        const missing = step.groups.some((group) => group.includes(NOWHERE));
        return {
          left: withGroups([], {
            on: new Set(source.states.filter((s) => s.accept).map((s) => s.id)),
          }),
          text: [
            t(
              "Begin with two groups: the states that accept, and the ones that don’t. States from different groups can never be merged.",
            ),
            ...(missing
              ? [t("A missing transition goes “nowhere”, which never accepts.")]
              : []),
          ].join(" "),
          next: t("Make the groups"),
        };
      }
      const { group, symbol, parts } = step;
      const to = (id: string) => {
        const target =
          id === NOWHERE
            ? NOWHERE
            : (source.transitions.find((x) => x.from === id && x.read === symbol)?.to ??
              NOWHERE);
        return groups.findIndex((other) => other.includes(target)) + 1;
      };
      return {
        left: withGroups(groups, {
          on: new Set(group),
          hot: new Set(
            source.transitions
              .filter(({ from, read }) => group.includes(from) && read === symbol)
              .map((x) => edgeKey(x.from, x.to)),
          ),
        }),
        rows: table(groups, group),
        text: t(
          "Look at group {number} on {symbol}: {moves}. They act differently, so the group falls apart.",
          {
            number: groups.indexOf(group) + 1,
            symbol: asWord(symbol),
            moves: listed(
              parts.map((part) =>
                tn(
                  part.length,
                  "{states} goes to group {group}",
                  "{states} go to group {group}",
                  { states: listed(names(part)), group: to(part[0]) },
                ),
              ),
            ),
          },
        ),
        next: t("Split the group"),
      };
    },
  };
}

/** The longest expression an arrow shows; the panel has all of it. */
const LABEL = 22;
const short = (e: Expression) => {
  const text = writeExpression(e);
  return text.length > LABEL ? `${text.slice(0, LABEL - 1)}…` : text;
};

function sightOf(view: Expressive, looks: Looks = {}, box?: Box): Sight {
  const arrows = new Map<string, Arrow>();
  for (const { from, to, on } of view.arrows) {
    const key = edgeKey(from, to);
    const old = arrows.get(key);
    if (old) old.lines.push(short(on));
    else arrows.set(key, { from, to, lines: [short(on)], transitions: [] });
  }
  return {
    states: view.states,
    edges: placeEdges(view.states, [...arrows.values()], view.start),
    start: view.start,
    looks,
    box,
  };
}

function expressionPlan(source: FaDoc): Plan {
  const { expression, steps } = toExpression(source);
  const written = writeExpression(expression);
  const first = steps[0].view;
  const name = saidOf(first);
  const sight = sightOf(first);
  const box = padded(boundsOf(sight.states, sight.edges, sight.start));
  return {
    length: steps.length,
    result: written,
    at: (count) => {
      const step = steps[count];
      if (count === 0)
        return {
          left: { ...whole(source), box },
          text: t(
            "Begin with a new start state S and a new accepting state F. ε connects them to the start and to every state that accepts, so nothing changes in the words.",
          ),
          next: t("Add S and F"),
        };
      const view = steps[count - 1].view;
      if (!step || step.why === "prepare")
        return {
          left: sightOf(view, {}, box),
          ...done(t("Done. One transition is left, and this is the expression on it:")),
        };
      const { state, changed } = step;
      return {
        left: sightOf(
          view,
          {
            on: new Set([state]),
            hot: new Set(
              view.arrows
                .filter(({ from, to }) => from === state || to === state)
                .map(({ from, to }) => edgeKey(from, to)),
            ),
          },
          box,
        ),
        text: changed.length
          ? t(
              "Take {state} away. Every way through it becomes one transition, next to what was there already.",
              { state: name(state) },
            )
          : t("Take {state} away. No way leads through it, so nothing else changes.", {
              state: name(state),
            }),
        ...(changed.length
          ? {
              rows: {
                head: [t("From"), t("To"), t("Expression")],
                rows: changed.map(({ from, to, on }) => ({
                  cells: [name(from), name(to), asExpression(writeExpression(on))],
                })),
              },
            }
          : {}),
        next: t("Take {state} away", { state: name(state) }),
      };
    },
  };
}

function nfaPlan(source: string): Plan {
  const { nfa, steps } = toNfa(readExpression(source));
  const final = whole(nfa);
  const box = padded(boundsOf(final.states, final.edges, final.start));
  return {
    length: steps.length - 1,
    result: nfa,
    at: (count) => {
      const { view } = steps[count];
      const step = steps[count + 1];
      if (!step || step.why === "begin")
        return {
          left: { ...final, box },
          ...done(
            t("Done. Every transition has one symbol or ε, so this is an automaton."),
          ),
        };
      const expression = asExpression(writeExpression(step.on));
      const text = {
        either: t(
          "{expression} is a choice. Each part gets a transition of its own, between the same states.",
          { expression },
        ),
        then: t(
          "{expression} has parts that follow each other. Put a state between them, so each part gets its own transition.",
          { expression },
        ),
        many: t(
          "{expression} repeats. Put a state in the middle that goes around as often as you like, with ε to get in and out.",
          { expression },
        ),
        nothing: t("∅ accepts no word at all, so its transition can go."),
      }[step.why];
      return {
        left: sightOf(view, { hot: new Set([edgeKey(step.from, step.to)]) }, box),
        text,
        next: t("Take it apart"),
      };
    },
  };
}
