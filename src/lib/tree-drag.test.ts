import { describe, expect, it } from "vitest";
import { pageLanding, slideLanding, slideTarget, type MeasuredRow } from "./tree-drag";

/** Rows of 28px under each other: `f:` a folder, `s:` a slide, the rest pages. */
const rows = (...names: string[]): MeasuredRow[] =>
  names.map((name, index) => ({
    kind: name.startsWith("f:") ? "folder" : name.startsWith("s:") ? "slide" : "page",
    key: name.replace(/^[fs]:/, ""),
    top: index * 28,
    height: 28,
  }));
/** The upper or lower half of a row. */
const upper = (row: number) => row * 28 + 5;
const lower = (row: number) => row * 28 + 22;

describe("where a page lands", () => {
  const tree = rows("f:Notes", "Notes/x.md", "a.md", "b.md", "c.md");
  const top = ["Notes", "a.md", "b.md", "c.md"];
  const at = (path: string, y: number) => pageLanding(tree, path, y, top, "c.md");

  it("is before or after the row under the pointer", () => {
    expect(at("a.md", lower(3))).toEqual({ row: "b.md", place: "after" });
    expect(at("a.md", upper(4))).toEqual({ row: "c.md", place: "before" });
    expect(at("c.md", upper(2))).toEqual({ row: "a.md", place: "before" });
  });

  it("is into the folder under the pointer, or next to a page in it", () => {
    expect(at("a.md", lower(0))).toEqual({ row: "Notes", place: "into" });
    expect(at("a.md", upper(1))).toEqual({ row: "Notes/x.md", place: "before" });
  });

  it("is nowhere new on the page itself or on the near side of its neighbours", () => {
    expect(at("b.md", upper(3))).toBeNull();
    expect(at("b.md", lower(2))).toBeNull();
    expect(at("b.md", upper(4))).toBeNull();
  });

  it("is after the last page at the top level in the space below the rows", () => {
    expect(at("a.md", 900)).toEqual({ row: "c.md", place: "after" });
    expect(at("c.md", 900)).toBeNull();
    expect(
      pageLanding(rows("f:Notes", "Notes/x.md"), "Notes/x.md", 900, []),
    ).toBeNull();
  });

  it("is under a presentation when over its slides", () => {
    const deck = rows("a.md", "deck.md", "s:deck.md#0", "s:deck.md#1", "b.md");
    const siblings = ["a.md", "deck.md", "b.md"];
    const landing = { row: "deck.md", place: "after" };
    expect(pageLanding(deck, "a.md", upper(2), siblings, "b.md")).toEqual(landing);
    expect(pageLanding(deck, "b.md", lower(3), siblings, "b.md")).toBeNull();
  });
});

describe("where a slide lands", () => {
  const tree = rows("d#1.md", "s:d#1.md#0", "s:d#1.md#1", "s:d#1.md#2", "s:e.md#0");
  const to = (index: number, y: number) => {
    const landing = slideLanding(tree, "d#1.md", index, y);
    return landing && slideTarget(landing, index);
  };

  it("is among the slides of its own presentation", () => {
    expect(to(0, lower(2))).toBe(1);
    expect(to(0, lower(3))).toBe(2);
    expect(to(2, upper(1))).toBe(0);
    expect(to(0, lower(4))).toBe(2);
    expect(to(2, upper(0))).toBe(0);
  });

  it("is nowhere new where it stands", () => {
    expect(to(1, upper(2))).toBeNull();
    expect(to(1, lower(1))).toBeNull();
    expect(to(1, upper(3))).toBeNull();
  });
});
