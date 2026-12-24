import { describe, expect, it } from "vitest";
import { check } from "./check.js";
import {
  addLine,
  assume,
  changeLine,
  endSubproof,
  removeLine,
  setPremises,
} from "./edit.js";
import { proof, written } from "./testing.js";

const start = () =>
  proof(
    `| ¬Q  AS
     | | P  AS
     | | Q  ifE 1, 3
     | | ⊥  notE 2, 4
     | ¬P  notI 3–5
     ¬Q → ¬P  ifI 2–6`,
    ["P → Q"],
    "¬Q → ¬P",
  );

describe("editing a proof", () => {
  it("numbers citations along with a new line", () => {
    const { doc, at } = addLine(start(), 2);
    expect(at).toBe(3);
    expect(doc.lines[2]).toEqual({ depth: 2, text: "", rule: "", cites: "" });
    expect(doc.lines.map(({ cites }) => cites)).toEqual([
      "",
      "",
      "",
      "1, 3",
      "2, 5",
      "3–6",
      "2–7",
    ]);
    const back = removeLine(doc, at)!;
    expect(written(back.doc)).toBe(written(start()));
  });

  it("numbers along with a premise", () => {
    const more = setPremises(start(), ["P → Q", "R"]);
    expect(check(more).done).toBe(true);
    expect(more.lines[2].cites).toBe("1, 4");
    expect(written(setPremises(more, ["P → Q"]))).toBe(written(start()));
  });

  it("starts and ends a subproof", () => {
    const { doc, at } = assume(start(), 6);
    expect(doc.lines[at - 1]).toMatchObject({ depth: 1, rule: "AS" });
    const ended = endSubproof(doc, at)!;
    expect(ended.doc.lines[ended.at - 1].depth).toBe(0);
    expect(endSubproof(start(), 6)).toBeNull();
  });

  it("starts and ends a subproof with a line that is still empty", () => {
    const added = addLine(start(), 6);
    const assumed = assume(added.doc, added.at);
    expect(assumed.at).toBe(added.at);
    expect(assumed.doc.lines).toHaveLength(added.doc.lines.length);
    expect(assumed.doc.lines.at(-1)).toMatchObject({ depth: 1, rule: "AS" });

    const inside = addLine(assumed.doc, assumed.at);
    const ended = endSubproof(inside.doc, inside.at)!;
    expect(ended.at).toBe(inside.at);
    expect(ended.doc.lines.at(-1)).toMatchObject({ depth: 0, text: "" });
  });

  it("marks what cited a line that is gone", () => {
    const { doc } = removeLine(start(), 3)!;
    expect(doc.lines.map(({ cites }) => cites)).toContain("2, ?");
  });

  it("moves a subproof up without its assumption", () => {
    const { doc } = removeLine(start(), 2)!;
    expect(doc.lines.map(({ depth }) => depth)).toEqual([1, 1, 1, 1, 0]);
  });

  it("changes one line", () => {
    expect(changeLine(start(), 1, { text: "R" }).lines[0].text).toBe("R");
  });
});
