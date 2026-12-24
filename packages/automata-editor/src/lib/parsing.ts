import { t, tn } from "@scholarkit/i18n";
import {
  canParse,
  llTable,
  membership,
  parseCyk,
  parseLl,
  parseOf,
  parseSlr,
  readGrammar,
  readWord,
  rewrite,
  search,
  slrTable,
  TooLarge,
  writeRule,
  writeSide,
  type Act,
  type Form,
  type Grammar,
  type GrammarDoc,
  type LlTable,
  type LrTable,
  type Parse,
  type Rules,
  type Verdict,
} from "@scholarkit/automata";
import { asSide } from "./math";
import type { Playable, Row, Telling } from "./run";
import { listed } from "./words";

/** What a parser makes of a grammar, before there is a word. */
export type Prepared =
  | { parser: "ll"; table: LlTable }
  | { parser: "slr"; table: LrTable }
  | { parser: "cyk"; normal: Rules; changed: boolean }
  | { parser: "search" }
  /** This grammar can't be given to the parser. */
  | { parser: "none"; why: string };

export function prepare(grammar: Grammar, parser: GrammarDoc["parser"]): Prepared {
  if (!canParse(grammar, parser))
    return {
      parser: "none",
      why: t(
        "This parser needs one variable on every left side. Use Brute force for this grammar.",
      ),
    };
  try {
    switch (parser) {
      case "ll":
        return { parser, table: llTable(grammar) };
      case "slr":
        return { parser, table: slrTable(grammar) };
      case "cyk": {
        const { result, steps } = rewrite(grammar, "normal");
        return { parser, normal: result, changed: steps.length > 0 };
      }
      case "search":
        return { parser };
    }
  } catch (error) {
    if (!(error instanceof TooLarge)) throw error;
    return { parser: "none", why: t("This grammar gets too large for this parser.") };
  }
}

/** One symbol, which can be longer than a character. */
const asSymbol = asSide(true);

/** Why a prepared parser can't decide, in words; null when it can. */
export function conflictIn(prepared: Prepared): string | null {
  if (prepared.parser === "ll") {
    const { conflict } = prepared.table;
    return (
      conflict &&
      t("For {variable} on {symbol} there is more than one rule: {rules}.", {
        variable: asSymbol(conflict.variable),
        symbol: asSymbol(conflict.on),
        rules: listed(conflict.rules.map((rule) => String(rule + 1))),
      })
    );
  }
  if (prepared.parser !== "slr" || !prepared.table.conflict) return null;
  const { state, on, actions } = prepared.table.conflict;
  const what = listed(
    actions.map((action) =>
      action.do === "shift"
        ? t("reading it")
        : action.do === "reduce"
          ? t("using rule {rule}", { rule: action.rule + 1 })
          : t("accepting"),
    ),
  );
  return t("In state {state} on {symbol} there is a choice between {actions}.", {
    state,
    symbol: asSymbol(on),
    actions: what,
  });
}

export interface ParseRun extends Playable {
  parse: Parse | null;
  /** The derivation, for brute force. */
  forms: Form[] | null;
  ambiguous: boolean;
  acts: Act[];
}

/** Everything about parsing one word; a text when there is nothing to step through. */
export function parseWord(
  grammar: Grammar,
  prepared: Prepared,
  text: string,
  other = false,
): ParseRun | string {
  const word = readWord(text, grammar);
  const set = asSide(grammar.spaced);
  const side = (symbols: readonly string[]) =>
    set(writeSide(symbols, grammar.variables, grammar.spaced));
  const rule = (index: number) =>
    set(writeRule(grammar.rules[index], grammar, grammar.spaced));
  try {
    if (prepared.parser === "none") return prepared.why;
    if (prepared.parser === "search") {
      const found = search(grammar, word);
      if (found.verdict !== "accepted")
        return found.verdict === "rejected"
          ? tn(
              found.tried,
              "Rejected: {count} line was tried, and no way leads to this word.",
              "Rejected: {count} lines were tried, and no way leads to this word.",
            )
          : tn(
              found.tried,
              "We stopped after {count} line. The word could still be further on.",
              "We stopped after {count} lines. The word could still be further on.",
            );
      const forms = other && found.other ? found.other : found.derivation;
      const free = canParse(grammar, "ll");
      const parse = free ? parseOf(grammar, forms) : null;
      const length = forms.length - 1;
      return {
        verdict: "accepted",
        length,
        parse,
        forms,
        ambiguous: found.other !== null,
        acts: forms.map(({ use }) =>
          use ? { do: "expand", rule: use.rule, on: null } : { do: "accept" },
        ),
        at: (index) => {
          const { use } = forms[index];
          return {
            rows: [],
            ...(use
              ? stepText(
                  index,
                  length,
                  t("Use rule {number}, {rule}.", {
                    number: use.rule + 1,
                    rule: rule(use.rule),
                  }),
                )
              : {
                  text: found.other
                    ? t(
                        "Accepted. There is a second tree for this word, so the grammar is ambiguous.",
                      )
                    : tn(
                        found.tried,
                        "Accepted, after trying {count} line.",
                        "Accepted, after trying {count} lines.",
                      ),
                }),
          };
        },
      };
    }

    const parse =
      prepared.parser === "ll"
        ? parseLl(grammar, prepared.table, word)
        : prepared.parser === "slr"
          ? parseSlr(grammar, prepared.table, word)
          : parseCyk(prepared.normal, word);
    const end = prepared.parser === "cyk" ? null : prepared.table.end;
    const length = parse.moments.length - 1;
    const verdict: Verdict = parse.accepted ? "accepted" : "rejected";
    const normal = prepared.parser === "cyk" ? prepared.normal : null;
    const start = normal && asSymbol(normal.start);
    const variable = (index: number) => asSymbol(grammar.rules[index].left[0]);

    const say = (act: Act): string => {
      switch (act.do) {
        case "expand":
          return t("{variable} on {symbol}: use rule {number}, {rule}.", {
            variable: variable(act.rule),
            symbol: asSymbol(act.on ?? ""),
            number: act.rule + 1,
            rule: rule(act.rule),
          });
        case "match":
          return t("{symbol} is on top of the stack, so read it.", {
            symbol: asSymbol(act.on),
          });
        case "shift":
          return t("Read {symbol} and go to state {state}.", {
            symbol: asSymbol(act.on),
            state: act.state,
          });
        case "reduce":
          return t(
            "Rule {number} is complete: {rule}. Put {variable} in its place and go to state {state}.",
            {
              number: act.rule + 1,
              rule: rule(act.rule),
              variable: variable(act.rule),
              state: act.state,
            },
          );
        case "cell": {
          const part = side(word.slice(act.from, act.from + act.size));
          if (!act.found.length) return t("No variable can become {part}.", { part });
          if (act.size === 1)
            return t("{variables} can become {part}.", {
              variables: listed(act.found.map((found) => asSymbol(found.variable))),
              part,
            });
          return t("{part}: {rules}.", {
            part,
            rules: listed(
              act.found.map(({ rule: index, split }) =>
                t("{rule} with {first} and {second}", {
                  rule: set(writeRule(normal!.rules[index], normal!, grammar.spaced)),
                  first: side(word.slice(act.from, act.from + split)),
                  second: side(word.slice(act.from + split, act.from + act.size)),
                }),
              ),
            ),
          });
        }
        case "accept":
          return start
            ? word.length
              ? t("Accepted: {start} can become the whole word.", { start })
              : t("Accepted: {start} can become empty.", { start })
            : t("Accepted: the whole word is read.");
        case "stuck":
          if (start)
            return word.length
              ? t("Rejected: {start} can’t become the whole word.", { start })
              : t("Rejected: {start} can’t become empty.", { start });
          if (act.state !== undefined)
            return act.on === end
              ? t("Rejected: the word ends too early for state {state}.", {
                  state: act.state,
                })
              : t("Rejected: state {state} has nothing for {symbol}.", {
                  state: act.state,
                  symbol: asSymbol(act.on),
                });
          if (act.top === undefined)
            return t("Rejected: the tree is complete, but {symbol} is left.", {
              symbol: asSymbol(act.on),
            });
          if (grammar.variables.has(act.top))
            return act.on === end
              ? t("Rejected: the word ends, and {variable} can’t become empty.", {
                  variable: asSymbol(act.top),
                })
              : t("Rejected: {variable} has no rule for {symbol}.", {
                  variable: asSymbol(act.top),
                  symbol: asSymbol(act.on),
                });
          return act.on === end
            ? t("Rejected: the word ends where {symbol} should be.", {
                symbol: asSymbol(act.top),
              })
            : t("Rejected: {found} is where {symbol} should be.", {
                found: asSymbol(act.on),
                symbol: asSymbol(act.top),
              });
      }
    };
    return {
      verdict,
      length,
      parse,
      forms: null,
      ambiguous: false,
      acts: parse.moments.map(({ act }) => act),
      at: (index) => {
        const { read, stack, act } = parse.moments[index];
        const input: Row = {
          label: t("Input"),
          cells: [...word, ...(end === null ? [] : [end])].map((symbol, i) => ({
            symbol,
            look:
              act.do === "cell"
                ? i >= act.from && i < act.from + act.size
                  ? "now"
                  : "next"
                : i < read
                  ? "read"
                  : i === read && end !== null
                    ? "now"
                    : "next",
          })),
        };
        return {
          rows: [
            input,
            ...(stack.length
              ? [
                  {
                    label: t("Stack"),
                    // Shown with its top at the right, where a parser from the bottom works.
                    cells: stack.map((symbol, i) => ({
                      symbol,
                      look:
                        i === stack.length - 1 ? ("now" as const) : ("next" as const),
                    })),
                  },
                ]
              : []),
          ],
          ...(index === length
            ? { text: say(act) }
            : stepText(index, length, say(act))),
        };
      },
    };
  } catch (error) {
    if (!(error instanceof TooLarge)) throw error;
    return t("This word takes too many steps to show.");
  }
}

const stepText = (step: number, count: number, text: string): Telling => ({
  lead: t("Step {step} of {count}.", { step: step + 1, count }),
  text,
});

/** Fewer lines than the parser itself tries: this runs for every word at once. */
const QUICK = 6_000;

/** Whether the grammar makes each word. */
export function verdictsOf(grammar: Grammar, words: readonly string[]): Verdict[] {
  if (!grammar.rules.length) return [];
  if (!canParse(grammar, "ll"))
    return words.map((word) => search(grammar, readWord(word, grammar), QUICK).verdict);
  let has: ReturnType<typeof membership>;
  try {
    has = membership(grammar);
  } catch (error) {
    if (!(error instanceof TooLarge)) throw error;
    return words.map(() => "unknown");
  }
  return words.map((word) => {
    const found = has(readWord(word, grammar));
    return found === null ? "unknown" : found ? "accepted" : "rejected";
  });
}

/** The tree on screen once it is complete, for a picture or for LaTeX. */
export function treeOf(doc: GrammarDoc): Pick<Parse, "nodes" | "roots"> | null {
  const word = doc.picked === null ? undefined : doc.words[doc.picked];
  if (word === undefined) return null;
  const grammar = readGrammar(doc.text, doc.split);
  if (!grammar.rules.length) return null;
  const prepared = prepare(grammar, doc.parser);
  if (conflictIn(prepared)) return null;
  const run = parseWord(grammar, prepared, word);
  return typeof run !== "string" && run.parse?.accepted ? run.parse : null;
}
