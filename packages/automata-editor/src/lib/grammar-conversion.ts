import { msg, t, tn } from "@scholarkit/i18n";
import {
  boundsOf,
  edgeKey,
  edgesOf,
  emptyGrammar,
  faToGrammar,
  grammarToFa,
  grammarToPda,
  padded,
  pdaToGrammar,
  readGrammar,
  rewrite,
  writeGrammar,
  writeRule,
  writeSide,
  type ConversionDoc,
  type FaDoc,
  type FromRules,
  type GrammarDoc,
  type PdaDoc,
  type Rewriting,
  type Rule,
  type Rules,
} from "@scholarkit/automata";
import type { Listing, Page, Plan, Rows } from "./conversion";
import { asName, asSide, asWord } from "./math";
import { listed } from "./words";

const same = (a: Rule, b: Rule) =>
  a.left.join("\n") === b.left.join("\n") && a.right.join("\n") === b.right.join("\n");
const has = (rules: readonly Rule[], rule: Rule) =>
  rules.some((other) => same(rule, other));

type OfRules = Extract<ConversionDoc, { source: GrammarDoc }>;

/** A grammar's own text can say how it is cut into symbols, so its result says the same. */
const docOf = (rules: Rules, spaced: boolean): GrammarDoc => ({
  ...emptyGrammar("", writeGrammar(rules, spaced)),
  split: spaced ? "spaces" : "characters",
});

export function grammarPlan(doc: OfRules): Plan {
  const grammar = readGrammar(doc.source.text, doc.source.split);
  switch (doc.to) {
    case "pda-ll":
    case "pda-lr":
      return pdaPlan(grammar, grammar.spaced, doc.to === "pda-ll" ? "down" : "up");
    case "fa":
      return faPlan(grammar, grammar.spaced);
    default:
      return rulesPlan(grammar, grammar.spaced, doc.to);
  }
}

function rulesPlan(
  grammar: Rules,
  spaced: boolean,
  how: "clean" | "normal" | "recursion" | "factor",
): Plan {
  const { steps, result } = rewrite(grammar, how);
  const listing = (
    { rules, variables }: Rules,
    title: string,
    look?: (rule: Rule) => Listing["rules"][number]["look"],
  ): Listing => ({
    title,
    spaced,
    rules: rules.map((rule) => ({
      text: writeRule(rule, { variables }, spaced),
      look: look?.(rule),
    })),
  });
  const DONE = {
    clean: msg("Done. No rule is empty, swaps one variable for another or is useless."),
    normal: msg(
      "Done. Every right side is two variables or one terminal: this is Chomsky normal form.",
    ),
    recursion: msg("Done. No variable can begin with itself any more."),
    factor: msg("Done. No two rules of a variable begin with the same symbol."),
  };
  return {
    length: steps.length,
    result: docOf(result, spaced),
    at: (count) => {
      const step = steps[count];
      const before = steps[count - 1]?.after ?? grammar;
      if (!step)
        return {
          left: listing(grammar, t("The grammar")),
          right: listing(result, t("The new rules")),
          text: t(DONE[how]),
          next: "",
        };
      return {
        left: listing(before, t("Before this step"), (rule) =>
          has(step.after.rules, rule) ? undefined : "gone",
        ),
        right: listing(step.after, t("After this step"), (rule) =>
          has(before.rules, rule) ? undefined : "new",
        ),
        text: rewritingText(step, asSide(spaced), (side) =>
          writeSide(side, step.after.variables, spaced),
        ),
        next: t("Go on"),
      };
    },
  };
}

function rewritingText(
  step: Rewriting,
  /** Sets rules and variables in math type. */
  set: (text: string) => string,
  side: (symbols: string[]) => string,
): string {
  switch (step.why) {
    case "start":
      return t(
        "{variable} can become empty and is also used inside a rule. The new start variable {fresh} keeps the two apart.",
        { variable: set(step.variable), fresh: set(step.fresh) },
      );
    case "empty":
      return [
        t(
          "{variables} can become empty. Write every rule that uses them with and without them, and drop the empty rules.",
          { variables: listed(step.about.map(set)) },
        ),
        ...(step.after.rules.some(({ right }) => !right.length)
          ? [
              t("Only {start} keeps one, for the empty word.", {
                start: set(step.after.start),
              }),
            ]
          : []),
      ].join(" ");
    case "unit":
      return tn(
        step.about.length,
        "{rules} only swaps one variable for another. Copy the rules of the second one in its place.",
        "{rules} only swap one variable for another. Copy the rules of the second one in their place.",
        { rules: listed(step.about.map(set)) },
      );
    case "barren":
      return tn(
        step.about.length,
        "{variables} never becomes a word, so every rule with it can go.",
        "{variables} never become a word, so every rule with them can go.",
        { variables: listed(step.about.map(set)) },
      );
    case "unreachable":
      return tn(
        step.about.length,
        "Nothing leads from {start} to {variables}, so its rules can go.",
        "Nothing leads from {start} to {variables}, so their rules can go.",
        { variables: listed(step.about.map(set)), start: set(step.after.start) },
      );
    case "terminals":
      return t(
        "A right side of two or more symbols may only have variables. So each terminal in one gets a variable: {rules}.",
        { rules: listed(step.about.map(set)) },
      );
    case "long":
      return tn(
        step.about.length,
        "A right side may have two symbols at most. Cut the longer ones in two, with the new variable {variables} for the rest.",
        "A right side may have two symbols at most. Cut the longer ones in two, with the new variables {variables} for the rest.",
        { variables: listed(step.about.map(set)) },
      );
    case "substitute":
      return t(
        "{variable} begins with {other}, which leads back to {variable}. Put the rules of {other} in its place, so {variable} begins with itself.",
        { variable: set(step.variable), other: set(step.other) },
      );
    case "recursion":
      return t(
        "{variable} begins with itself. Write first what it can begin with, and let the new variable {fresh} repeat what comes after.",
        { variable: set(step.variable), fresh: set(step.fresh) },
      );
    case "factor":
      return t(
        "Rules of {variable} begin with the same {prefix}. Write that once, and let the new variable {fresh} choose how it goes on.",
        {
          variable: set(step.variable),
          prefix: set(side(step.prefix)),
          fresh: set(step.fresh),
        },
      );
  }
}

/** The rules at the left, the one at work marked, and the automaton growing at the right. */
function growing<D extends FaDoc | PdaDoc>(
  grammar: Rules,
  spaced: boolean,
  { doc, own, fixed }: FromRules<D>,
  /** What there is before the first rule, when that takes a step. */
  begin: string | null,
  each: (rule: Rule, index: number) => string,
  done: string,
): Plan {
  const first = begin === null ? 0 : 1;
  const all = edgesOf(doc);
  const box = padded(boundsOf(doc.states, all, doc.start));
  const main = new Set(
    doc.kind === "fa" ? [...grammar.variables, "end"] : doc.states.map(({ id }) => id),
  );
  return {
    length: own.length + first,
    result: doc,
    at: (count) => {
      const at = count - first;
      const finished = at >= own.length;
      const mine = finished ? [] : at < 0 ? fixed : own[at];
      const there = [...fixed, ...own.slice(0, Math.max(0, at)).flat()];
      const shown = {
        ...doc,
        transitions: [...new Set([...there, ...mine])].map((i) => doc.transitions[i]),
      } as D;
      const before = new Set(
        (at < 0 ? [] : there).map((i) =>
          edgeKey(doc.transitions[i].from, doc.transitions[i].to),
        ),
      );
      const keys = new Set(
        mine.map((i) => edgeKey(doc.transitions[i].from, doc.transitions[i].to)),
      );
      const touched = new Set(shown.transitions.flatMap(({ from, to }) => [from, to]));
      const states = doc.states.filter(({ id }) => main.has(id) || touched.has(id));
      const page: Page = {
        left: {
          title: t("The grammar"),
          spaced,
          rules: grammar.rules.map((rule, i) => ({
            text: writeRule(rule, grammar, spaced),
            look: i === at ? "hot" : undefined,
          })),
        },
        right: {
          title: t("The automaton"),
          states,
          edges: edgesOf({ ...shown, states }),
          start: doc.start,
          box,
          looks: {
            hot: new Set([...keys].filter((key) => before.has(key))),
            ghosts: new Set([...keys].filter((key) => !before.has(key))),
          },
        },
        text: finished ? done : at < 0 ? begin! : each(grammar.rules[at], at),
        next: finished ? "" : at < 0 ? t("Add these") : t("Add this rule"),
      };
      return page;
    },
  };
}

function pdaPlan(grammar: Rules, spaced: boolean, way: "down" | "up"): Plan {
  const made = grammarToPda(grammar, way);
  const { short } = made;
  const other = [...short].filter(([variable, letter]) => variable !== letter);
  const text = (side: readonly string[]) =>
    asWord(side.map((symbol) => short.get(symbol) ?? symbol).join(""));
  const start = text([grammar.start]);
  return growing(
    grammar,
    spaced,
    made,
    [
      way === "down"
        ? t(
            "Begin with {start} on the stack. A terminal on top can be read. The word is accepted when only Z is left.",
            { start },
          )
        : t(
            "Every terminal that is read goes on the stack. The word is accepted when {start} is all there is on top of Z.",
            { start },
          ),
      ...(other.length
        ? [
            t("On the stack a variable is one character: {names}.", {
              names: listed(
                other.map(([variable, letter]) =>
                  t("{letter} for {variable}", {
                    letter: asWord(letter),
                    variable: asSide(spaced)(variable),
                  }),
                ),
              ),
            }),
          ]
        : []),
    ].join(" "),
    ({ left, right }) => {
      const variable = text(left);
      const side = text(right);
      if (way === "down")
        return right.length
          ? t("When {variable} is on top of the stack, put {side} in its place.", {
              variable,
              side,
            })
          : t("When {variable} is on top of the stack, it can go.", { variable });
      return right.length
        ? t(
            "When {side} is on top of the stack, put {variable} in its place. The last symbol is on top, so the transition takes them off in reverse.",
            { side, variable },
          )
        : t("{variable} can go on the stack at any time.", { variable });
    },
    way === "down"
      ? t(
          "Done. The automaton builds the parse tree from the top, as an LL parser does.",
        )
      : t(
          "Done. The automaton builds the parse tree from the bottom, as an LR parser does.",
        ),
  );
}

function faPlan(grammar: Rules, spaced: boolean): Plan {
  const made = grammarToFa(grammar);
  const name = new Map(made.doc.states.map((state) => [state.id, asName(state.name)]));
  const right = made.doc.start !== "end";
  const last = name.get("end")!;
  return growing(
    grammar,
    spaced,
    made,
    null,
    (rule, i) => {
      const places = made.own[i].map((place) => made.doc.transitions[place]);
      const from = name.get(places[0].from)!;
      const to = name.get(places.at(-1)!.to)!;
      const word = asWord(places.map(({ read }) => read).join(""));
      const reads = places.some(({ read }) => read);
      const text = reads
        ? t("This rule goes from {from} to {to} on {word}.", { from, to, word })
        : t("This rule goes from {from} to {to} without reading.", { from, to });
      const more =
        places.length > 1 ? ` ${t("Each symbol gets its own transition.")}` : "";
      const ends = !rule.right.some((symbol) => grammar.variables.has(symbol));
      const why = ends
        ? ` ${
            right
              ? t("It has no variable, so it ends in {state}.", { state: last })
              : t("It has no variable, so it begins in {state}.", { state: last })
          }`
        : "";
      return text + more + why;
    },
    t(
      "Done. Every variable is a state, and every way to an accepting state is a derivation.",
    ),
  );
}

/** From an automaton to a grammar. */
export function toGrammarPlan(source: FaDoc | PdaDoc): Plan {
  const isPda = source.kind === "pda";
  const { grammar, steps, means } = isPda ? pdaToGrammar(source) : faToGrammar(source);
  const name = new Map(source.states.map((state) => [state.id, asName(state.name)]));
  const nameOf = (id: string) =>
    name.get(id) ?? (id === "last" ? t("the end") : t("in between"));
  const variables = new Map([...means].map(([variable, { from }]) => [from, variable]));
  const all = { states: source.states, edges: edgesOf(source), start: source.start };
  const table: Rows | undefined = isPda
    ? {
        head: [t("Variable"), t("From"), t("Takes off"), t("To")],
        rows: [...means].map(([variable, { from, top, to }]) => ({
          cells: [asName(variable), nameOf(from), asWord(top ?? ""), nameOf(to ?? "")],
        })),
      }
    : undefined;
  return {
    length: steps.length,
    result: docOf(grammar, false),
    at: (count) => {
      const step = steps[count];
      const listing: Listing = {
        title: t("The grammar"),
        spaced: false,
        rules: steps.slice(0, count + 1).flatMap(({ rules }, i) =>
          rules.map((rule) => ({
            text: writeRule(rule, grammar, false),
            look: i === count ? ("new" as const) : undefined,
          })),
        ),
      };
      const left = { ...all, title: t("The automaton") };
      if (!step)
        return {
          left,
          right: listing,
          rows: table,
          text: isPda
            ? t(
                "Done. The grammar makes the words the automaton accepts. You can shorten it: open it, then remove its empty and unit rules.",
              )
            : t("Done. The grammar makes the words the automaton accepts."),
          next: "",
        };
      const { rules, states, transitions } = step;
      const looks = {
        on: new Set(states),
        hot: new Set(
          transitions.map((i) =>
            edgeKey(source.transitions[i].from, source.transitions[i].to),
          ),
        ),
      };
      let text: string;
      if (!isPda) {
        const [state] = states;
        const accepts = source.states.some(({ id, accept }) => id === state && accept);
        text = [
          t("{state} becomes the variable {variable}.", {
            state: nameOf(state),
            variable: asName(variables.get(state) ?? ""),
          }),
          ...(transitions.length
            ? [
                t(
                  "Each transition from it is a rule: what it reads, then where it goes.",
                ),
              ]
            : []),
          ...(accepts ? [t("It accepts, so it can also become empty.")] : []),
        ].join(" ");
      } else if (!transitions.length)
        text = t(
          "A variable stands for going from one state to another while one symbol goes off the stack. ⊥ is a mark under Z: once the automaton accepts, it empties the stack, ⊥ last.",
        );
      else {
        const { from, to, read, pop, push } = (source as PdaDoc).transitions[
          transitions[0]
        ];
        const values = { from: nameOf(from), to: nameOf(to), pop: asWord(pop || "ε") };
        text = [
          t("The transition from {from} to {to} takes off {pop}.", values),
          read
            ? t("Its rules begin with {symbol}, which it reads.", {
                symbol: asWord(read),
              })
            : t("It reads nothing."),
          push
            ? tn(
                [...push].length,
                "It puts {push} on the stack, so a variable follows for taking that off.",
                "It puts {push} on the stack, so a variable follows for taking each of those off.",
                { push: asWord(push) },
              )
            : t("It puts nothing back."),
        ].join(" ");
      }
      return {
        left: { ...left, looks },
        right: listing,
        rows: table,
        text,
        next: tn(rules.length, "Add this rule", "Add these rules"),
      };
    },
  };
}
