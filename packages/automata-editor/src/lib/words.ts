import { currentLanguage, t } from "@scholarkit/i18n";
import {
  choiceIn,
  EPSILON,
  grammarKind,
  pdaChoice,
  readGrammar,
  shortExpression,
  tmChoice,
  type AutomatonDoc,
  type Doc,
  type Problem,
} from "@scholarkit/automata";
import { asName, asWord } from "./math";

/** "q0", "q0 and q1", "q0, q1 and q2". */
export const listed = (items: readonly string[]): string =>
  new Intl.ListFormat(currentLanguage() === "en" ? "en-GB" : currentLanguage()).format(
    items,
  );

/** A word to read in a sentence: the empty one would not show. */
export const named = (word: string): string =>
  word === "" ? t("the empty word") : word;

export const symbolName = (symbol: string): string => symbol || EPSILON;

export function kindLabel(doc: Doc): string {
  switch (doc.kind) {
    case "fa":
      if (!doc.transitions.length) return t("Finite automaton");
      return choiceIn(doc)
        ? t("Finite automaton, nondeterministic")
        : t("Finite automaton, deterministic");
    case "pda":
      return t("Pushdown automaton");
    case "tm":
      return doc.tapes > 1
        ? t("Turing machine, {count} tapes", { count: doc.tapes })
        : t("Turing machine");
    case "lsystem":
      return t("L-system");
    case "grammar": {
      const grammar = readGrammar(doc.text, doc.split);
      if (!grammar.rules.length) return t("Grammar");
      switch (grammarKind(grammar)) {
        case "right-linear":
        case "left-linear":
          return t("Regular grammar");
        case "context-free":
          return t("Context-free grammar");
        case "unrestricted":
          return t("Unrestricted grammar");
      }
    }
    // eslint-disable-next-line no-fallthrough -- every kind of grammar has returned
    case "conversion":
      return t("Conversion");
  }
}

/** What there is to know about an automaton: whether it ever has to choose, and why. */
export function aboutChoice(doc: AutomatonDoc): string {
  const name = (id: string) =>
    asName(doc.states.find((state) => state.id === id)?.name ?? id);
  if (doc.kind === "fa") {
    const choice = choiceIn(doc);
    if (!choice)
      return t("Deterministic: no state has two transitions on the same symbol.");
    return choice.why === "empty"
      ? t("Nondeterministic: {state} has a transition on ε.", {
          state: name(choice.state),
        })
      : t("Nondeterministic: {state} has more than one transition on {symbol}.", {
          state: name(choice.state),
          symbol: asWord(choice.symbol),
        });
  }
  const state = doc.kind === "pda" ? pdaChoice(doc) : tmChoice(doc);
  return state
    ? t("Nondeterministic: {state} can have a choice between transitions.", {
        state: asName(state.name),
      })
    : t("Deterministic: there is never a choice between transitions.");
}

export const expressionOf = (doc: AutomatonDoc): string | null =>
  doc.kind === "fa" ? shortExpression(doc) : null;

/** Why a rule of a grammar can't be read. */
export function grammarProblem({ line, why }: Problem): string {
  const values = { line: line + 1 };
  switch (why) {
    case "arrow":
      return t("Line {line} has no arrow. Write a rule as S → a S b.", values);
    case "left":
      return t(
        "Line {line} has nothing before the arrow. Write a variable there.",
        values,
      );
    case "variable":
      return t(
        "Line {line} has no variable before the arrow. A variable starts with a capital letter.",
        values,
      );
  }
}
