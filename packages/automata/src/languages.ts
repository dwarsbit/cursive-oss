import { runFa } from "./fa.js";
import { isContextFree, readGrammar } from "./grammar.js";
import {
  alphabet,
  symbols,
  type FaDoc,
  type GrammarDoc,
  type PdaDoc,
} from "./model.js";
import { membership } from "./parse.js";
import { runPda } from "./pda.js";

/** A document that says which words are in a language. */
export type LanguageDoc = FaDoc | PdaDoc | GrammarDoc;

export interface Language {
  terminals: string[];
  /** Null when that can't be told in time. */
  has: (word: readonly string[]) => boolean | null;
}

/** The language of an automaton or a grammar without context; null for any other grammar. */
export function languageOf(doc: LanguageDoc): Language | null {
  if (doc.kind === "grammar") {
    const grammar = readGrammar(doc.text, doc.split);
    if (!grammar.rules.length || !isContextFree(grammar)) return null;
    return { terminals: grammar.terminals, has: membership(grammar) };
  }
  if (doc.start === null) return null;
  const accepting = new Set(doc.states.filter((s) => s.accept).map((s) => s.id));
  return {
    terminals: alphabet(doc),
    has: (word) => {
      const text = word.join("");
      if (symbols(text).length !== word.length) return false;
      if (doc.kind === "fa")
        return [...runFa(doc, text).at(-1)!].some((id) => accepting.has(id));
      const { verdict } = runPda(doc, text, 4_000);
      return verdict === "unknown" ? null : verdict === "accepted";
    },
  };
}

export type WordComparison =
  | { same: true; /** The length up to which every word was tried. */ upTo: number }
  | { same: false; word: string[]; by: "first" | "second" };

/**
 * Tries every word, the short ones first, until two languages disagree on one. No method can
 * decide this for grammars in general, so agreeing only counts for the words that were tried.
 */
export function compareLanguages(
  first: Language,
  second: Language,
  most = 20_000,
  time = 1_500,
): WordComparison {
  const terminals = [...new Set([...first.terminals, ...second.terminals])].sort();
  const until = Date.now() + time;
  let words: string[][] = [[]];
  let count = 0;
  /** Up to here every word had an answer from both. */
  let sure = Infinity;
  const agree = (size: number) => ({
    same: true as const,
    upTo: Math.max(0, Math.min(size, sure)),
  });
  for (let size = 0; ; size++) {
    for (const word of words) {
      const a = first.has(word);
      const b = second.has(word);
      if (a === null || b === null) sure = Math.min(sure, size - 1);
      else if (a !== b) return { same: false, word, by: a ? "first" : "second" };
      if (Date.now() > until) return agree(size - 1);
    }
    count += words.length;
    if (!terminals.length || count + words.length * terminals.length > most)
      return agree(size);
    words = words.flatMap((word) => terminals.map((symbol) => [...word, symbol]));
  }
}
