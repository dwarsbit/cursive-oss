/** A part of something in math type, and how it is set; without a look it is upright. */
export interface Piece {
  text: string;
  look?: "letter" | "low" | "high" | "word" | "quiet";
}

const LETTER = /\p{L}/u;
export const PRIMES = "'’′";
/** A letter with a number and primes: q0 and E′. */
const INDEXED = new RegExp(`^(\\p{L})(\\d*)([${PRIMES}]*)$`, "u");

const sign = (c: string): Piece =>
  LETTER.test(c)
    ? { text: c, look: "letter" }
    : { text: c === "*" ? "∗" : c === "-" ? "−" : c };

/** A letter with its number set low and its primes high; null for anything else. */
export const indexed = (text: string): Piece[] | null => {
  const found = INDEXED.exec(text);
  if (!found) return null;
  const [, letter, low, primes] = found;
  return [
    { text: letter, look: "letter" },
    ...(low ? [{ text: low, look: "low" as const }] : []),
    ...(primes ? [{ text: "′".repeat(primes.length), look: "high" as const }] : []),
  ];
};

/** The name of a state, or several in a set: q₀, and longer names upright as they are. */
export const nameMath = (name: string): Piece[] =>
  (name.match(new RegExp(`\\p{L}+\\d*[${PRIMES}]*|[^\\p{L}]+`, "gu")) ?? []).flatMap(
    (part) => indexed(part) ?? [{ text: part }],
  );

/** A word of an automaton: every character is a symbol. */
export const wordMath = (word: string): Piece[] => [...word].map(sign);

/** An expression, and what is on an arrow: a star after something is raised. */
export const expressionMath = (text: string): Piece[] =>
  [...text].map((c, i, all) =>
    c === "*" && i > 0 && !/[\s,(|]/.test(all[i - 1])
      ? { text: "∗", look: "high" }
      : sign(c),
  );

/** How far a low or a high piece moves, and how small it is, for the size around it. */
export const LOW = 0.2;
export const HIGH = -0.36;
export const SMALL = 0.7;

/** How far a piece moves down from the line, for the size around it. */
export const shiftOf = ({ look }: Piece): number =>
  look === "low" ? LOW : look === "high" ? HIGH : 0;
