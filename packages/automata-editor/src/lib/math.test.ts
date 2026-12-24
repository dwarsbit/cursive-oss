import { describe, expect, it } from "vitest";
import {
  asName,
  asSide,
  expressionMath,
  nameMath,
  plain,
  said,
  sideMath,
  type Piece,
} from "./math";

/** Pieces in short: _low, ^high, *word*, /letter/. */
const short = (pieces: Piece[]) =>
  pieces
    .map(({ text, look }) =>
      look === "low"
        ? `_${text}`
        : look === "high"
          ? `^${text}`
          : look === "word"
            ? `*${text}*`
            : look === "letter"
              ? `/${text}/`
              : text,
    )
    .join("");

describe("math type", () => {
  it("sets the names of states", () => {
    expect(short(nameMath("q0"))).toBe("/q/_0");
    expect(short(nameMath("{q0, q12}"))).toBe("{/q/_0, /q/_12}");
    expect(short(nameMath("even"))).toBe("even");
    expect(short(nameMath("A′"))).toBe("/A/^′");
  });

  it("raises a star that repeats, not one that is a symbol", () => {
    expect(short(expressionMath("(0|1)*a"))).toBe("(0|1)^∗/a/");
    expect(short(expressionMath("+, *"))).toBe("+, ∗");
    expect(short(expressionMath("*"))).toBe("∗");
  });

  it("sets rules with and without spaces between the symbols", () => {
    expect(short(sideMath("T' → * F T' | ε", true))).toBe("/T/^′ → ∗ /F/ /T/^′ | /ε/");
    expect(short(sideMath("F → ( E ) | id", true))).toBe("/F/ → ( /E/ ) | *id*");
    expect(short(sideMath("S → aS1 | \\A", false))).toBe("/S/ → /a//S/1 | /A/");
  });

  it("finds what is filled in in a sentence", () => {
    const sentence = `In ${asName("q0")} on ${asSide(true)("id")}.`;
    expect(
      said(sentence).map((part) => (typeof part === "string" ? part : short(part))),
    ).toEqual(["In ", "/q/_0", " on ", "*id*", "."]);
    expect(plain(sentence)).toBe("In q0 on id.");
  });
});
