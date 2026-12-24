import { describe, expect, it } from "vitest";
import { check } from "./check.js";
import { proof } from "./testing.js";
import { treeOf, type Tree, type TreeNode } from "./tree.js";

const drawn = ({ text, rule, closes, closed, above }: TreeNode): string =>
  `${above.length ? `(${above.map(drawn).join(" ; ")}) ` : ""}${text}${
    closed ? `[${closed}]` : ""
  }${rule ? ` ${rule}${closes.join()}` : ""}`;

describe("a proof as a tree", () => {
  it("closes assumptions by number", () => {
    const text = `
      | ¬Q  AS
      | | P  AS
      | | Q  ifE 1, 3
      | | ⊥  notE 2, 4
      | ¬P  notI 3–5
      ¬Q → ¬P  ifI 2–6`;
    const { root, open, closed } = treeOf(
      check(proof(text, ["P → Q"], "¬Q → ¬P")),
    ) as Tree;
    expect(drawn(root)).toBe(
      "(((¬Q[2] ; (P → Q ; P[1]) Q ifE) ⊥ notE) ¬P notI1) ¬Q → ¬P ifI2",
    );
    expect(open).toEqual([1]);
    expect(closed.map(({ number, line }) => [number, line])).toEqual([
      [1, 3],
      [2, 2],
    ]);
  });

  it("leaves out repeated lines and marks gaps", () => {
    const { root } = treeOf(check(proof("P  R 1\nQ  ifE 2, 1", ["P"], "Q"))) as Tree;
    expect(root).toMatchObject({ text: "Q", gap: true, above: [] });
  });

  it("is nothing without lines", () => {
    expect(treeOf(check(proof("", [], "Q")))).toBeNull();
  });
});
