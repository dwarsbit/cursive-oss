// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import {
  drawingOf,
  emptyLSystem,
  grow,
  hasChance,
  lSystemPicture,
  lSystemTikz,
  MOST_SYMBOLS,
  readDoc,
  readJflap,
  readLSystem,
  toPdf,
  toSvg,
  walk,
  writeJflapLSystem,
  type LSystemDoc,
} from "./index.js";

const word = (start: string, text: string, rounds: number, seed = 1) =>
  grow(readLSystem({ start, text }), rounds, seed).word.join("");

describe("L-systems", () => {
  it("rewrite every symbol at once", () => {
    const algae = (rounds: number) => word("A", "A → AB\nB → A", rounds);
    expect([0, 1, 2, 3, 4].map(algae)).toEqual(["A", "AB", "ABA", "ABAAB", "ABAABABA"]);
    expect(word("AX", "A → ε\nX → XA", 2)).toBe("XA");
  });

  it("read rules with a chance and a context, and say what is wrong", () => {
    const { rules, problems } = readLSystem({
      start: "F",
      text: "33.5% F -> F [ + F ]\nA B < C > D → E\nF\n → F\n120% F → F\nA < B < C → D\nAB → C",
    });
    expect(rules).toEqual([
      {
        line: 0,
        symbol: "F",
        before: [],
        after: [],
        chance: 33.5,
        right: [..."F[+F]"],
      },
      {
        line: 1,
        symbol: "C",
        before: ["A", "B"],
        after: ["D"],
        chance: null,
        right: ["E"],
      },
    ]);
    expect(problems.map(({ line, why }) => `${line} ${why}`)).toEqual([
      "2 arrow",
      "3 left",
      "4 chance",
      "5 context",
      "6 context",
    ]);
  });

  it("send a signal along a branch, past what is on the side", () => {
    // From the book by Prusinkiewicz and Lindenmayer: a signal goes up from the root.
    const up = (rounds: number) => word("J[+I]I[-I]I", "J < I → J", rounds);
    expect(up(1)).toBe("J[+J]J[-I]I");
    expect(up(2)).toBe("J[+J]J[-J]J");
    const down = (rounds: number) => word("I[+I]I[-I]J", "I > J → J", rounds);
    expect(down(1)).toBe("I[+I]J[-I]J");
    expect(down(2)).toBe("J[+I]J[-I]J");
  });

  it("let chance decide the same way each time, for the same seed", () => {
    const rules = "50% F → FF\n50% F → G";
    expect(word("FFFF", rules, 5, 7)).toBe(word("FFFF", rules, 5, 7));
    const all = new Set(
      Array.from({ length: 20 }, (_, i) => word("FFFF", rules, 2, i)),
    );
    expect(all.size).toBeGreaterThan(5);
    // One rule at 30% leaves the symbol as it is the rest of the time.
    const kept = [...word("A".repeat(10_000), "30% A → B", 1)].filter((s) => s === "A");
    expect(kept.length / 10_000).toBeCloseTo(0.7, 1);
    expect(hasChance(readLSystem({ start: "F", text: rules }))).toBe(true);
    expect(hasChance(readLSystem({ start: "F", text: "F → G\nG → F" }))).toBe(false);
  });

  it("stop before a word gets too long", () => {
    const grown = grow(readLSystem({ start: "F", text: "F → FFFF" }), 20, 1);
    expect(grown.rounds).toBe(8);
    expect(grown.word.length).toBeLessThan(MOST_SYMBOLS);
  });

  it("draw a path", () => {
    const way = { angle: 90, heading: 90 };
    // + turns right: up, right, down and back.
    const square = walk([..."F+F+F+F"], way);
    expect(square.lines).toBe(4);
    expect(square.strokes).toHaveLength(1);
    expect(square.box.width).toBeCloseTo(640);
    expect(square.box.height).toBeCloseTo(640);
    expect(square.strokes[0].points[2].x).toBeCloseTo(640);
    expect(square.strokes[0].points[2].y).toBeCloseTo(-640);
    const tree = walk([..."F[+F]fF|F"], way);
    expect(tree.strokes.map(({ depth }) => depth)).toEqual([0, 1, 0]);
    expect(walk([..."{F+F+F}"], way).areas).toHaveLength(1);
    expect(walk([..."]]}{+"], way).strokes).toEqual([]);
  });

  it("leave as a picture, as TikZ and as a JFLAP file", () => {
    const plant: LSystemDoc = {
      ...emptyLSystem("Plant", "X", "X → F+[[X]-X]-F[-FX]+X\nF → FF"),
      rounds: 3,
      width: 1,
    };
    expect(drawingOf(plant).lines).toBe(
      drawingOf(plant).word.filter((symbol) => symbol === "F").length,
    );
    const picture = lSystemPicture(plant)!;
    expect(toSvg(picture)).toContain("<path");
    expect(toPdf(picture).length).toBeGreaterThan(500);
    expect(lSystemTikz(plant)).toContain("\\draw[black!100");
    expect(lSystemTikz({ ...plant, rounds: 6 })).toBeNull();
    expect(lSystemPicture({ ...plant, start: "+" })).toBeNull();

    const file = writeJflapLSystem(plant)!;
    expect(file).toContain("<right>g + [ [ X ] - X ] - g [ - g X ] + X</right>");
    const back = readJflap(file, "Plant") as LSystemDoc;
    expect({ ...back, id: "", rounds: 3 }).toEqual({ ...plant, id: "" });
    expect({ ...readDoc(JSON.parse(JSON.stringify(plant))), id: "" }).toEqual({
      ...plant,
      id: "",
    });
    expect(writeJflapLSystem({ ...plant, text: "50% X → F" })).toBeNull();
  });

  it("open what JFLAP 4 saved", () => {
    const doc = readJflap(
      `<?xml version="1.0"?><structure><type>lsystem</type><axiom>B</axiom>
      <production><left>B</left><right>[ T L - B + + B ]</right></production>
      <production><left>L</left><right>[ { - g + + g % - - g } ]</right></production>
      <production><left>T</left><right>T g</right><right>T leaf F</right></production></structure>`,
      "Tree",
    ) as LSystemDoc;
    expect(doc.start).toBe("B");
    expect(doc.text).toBe("B → [TL-B++B]\nL → [{-F++F|--F}]\nT → TF\nT → TAC");
    expect(doc.angle).toBe(15);
  });
});
