import { writeSide, type Grammar } from "./grammar.js";
import { padded, type Picture } from "./picture.js";

const SIZE = 16;
const STEP = 26;
/** How wide a letter of a monospaced font is, for its size. */
const LETTER = 0.602;

/** Lines of text as a picture, in a monospaced font and with their left sides under each other. */
export function linesPicture(lines: readonly string[]): Picture {
  const longest = Math.max(...lines.map((line) => [...line].length));
  const width = longest * SIZE * LETTER;
  return {
    box: padded({ x: 0, y: 0, width, height: lines.length * STEP }, 16),
    marks: lines.map((line, i) => ({
      is: "text",
      at: { x: width / 2, y: (i + 0.5) * STEP },
      // Every line is as long as the longest, so centered text lines up on the left.
      text:
        line.replaceAll(" ", "\u00a0") + "\u00a0".repeat(longest - [...line].length),
      size: SIZE,
      mono: true,
    })),
  };
}

/** The rules of a grammar as a picture, with the sides of one variable on one line. */
export function rulesPicture({
  rules,
  variables,
  spaced,
}: Pick<Grammar, "rules" | "variables" | "spaced">): Picture {
  const side = (symbols: readonly string[]) => writeSide(symbols, variables, spaced);
  const groups = new Map<string, string[]>();
  for (const { left, right } of rules)
    groups.set(side(left), [...(groups.get(side(left)) ?? []), side(right)]);
  const longest = Math.max(...[...groups.keys()].map((left) => [...left].length));
  return linesPicture(
    [...groups].map(
      ([left, rights]) =>
        `${left}${" ".repeat(longest - [...left].length)} → ${rights.join(" | ")}`,
    ),
  );
}
