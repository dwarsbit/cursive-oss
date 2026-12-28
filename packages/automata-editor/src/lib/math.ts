import {
  EPSILON,
  expressionMath,
  indexed,
  nameMath,
  PRIMES,
  wordMath,
  type Piece,
} from "@scholarkit/automata";

export { expressionMath, nameMath, wordMath, type Piece };

/** One symbol of a grammar: a variable, a character, or a longer terminal such as id. */
export function symbolMath(symbol: string): Piece[] {
  const found = indexed(symbol);
  if (found) return found;
  if ([...symbol].length < 2) return wordMath(symbol);
  return /^\p{Ll}/u.test(symbol) ? [{ text: symbol, look: "word" }] : nameMath(symbol);
}

/** Rules, or a part of one, as text: with `spaced` a symbol can be longer than a character. */
export function sideMath(text: string, spaced: boolean): Piece[] {
  const parts = spaced
    ? text.split(/(\s+)/)
    : (text.match(
        new RegExp(`\\\\.[${PRIMES}]*|\\s+|[^\\s\\\\][${PRIMES}]*|\\\\`, "gsu"),
      ) ?? []);
  return parts.filter(Boolean).flatMap((part) => {
    if (/^\s/.test(part)) return [{ text: " " }];
    if (part === "|") return [{ text: "|", look: "quiet" }];
    if (part === EPSILON) return [{ text: EPSILON, look: "letter" }];
    return symbolMath(part.replace(/\\(.)/gsu, "$1"));
  });
}

// Sentences are translated as a whole, with states and rules filled in. These marks around what
// is filled in say how to set it, also when a language puts it elsewhere.
const OPEN = "\uE000";
const CLOSE = "\uE001";
const KINDS = {
  n: nameMath,
  w: wordMath,
  x: expressionMath,
  s: (text: string) => sideMath(text, true),
  c: (text: string) => sideMath(text, false),
};
const marked = (kind: keyof typeof KINDS) => (text: string) =>
  `${OPEN}${kind}${text}${CLOSE}`;

export const asName = marked("n");
export const asWord = marked("w");
export const asExpression = marked("x");
/** For a grammar whose symbols have spaces between them, or not. */
export const asSide = (spaced: boolean) => marked(spaced ? "s" : "c");

/** A sentence cut into plain text and math. */
export function said(sentence: string): Array<string | Piece[]> {
  return sentence
    .split(new RegExp(`(${OPEN}[^${CLOSE}]*${CLOSE})`, "u"))
    .filter(Boolean)
    .map((part) =>
      part.startsWith(OPEN)
        ? KINDS[part[1] as keyof typeof KINDS](part.slice(2, -1))
        : part,
    );
}

/** A sentence without the marks, where there is no type to set. */
export const plain = (sentence: string): string =>
  sentence.replace(new RegExp(`${OPEN}.|${CLOSE}`, "gu"), "");
