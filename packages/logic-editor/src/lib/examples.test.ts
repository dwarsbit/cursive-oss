import { check, find, formulaOf, readDoc, tableOf } from "@scholarkit/logic";
import { describe, expect, it } from "vitest";
import { EXAMPLES } from "./examples";

const made = (id: string) => EXAMPLES.find((own) => own.id === id)!.make();

describe("the examples", () => {
  it.each(EXAMPLES.map(({ id }) => id))("%s survives a file or a link", (id) => {
    const doc = made(id);
    expect({ ...readDoc(JSON.parse(JSON.stringify(doc))), id: "" }).toEqual({
      ...doc,
      id: "",
    });
  });

  it("have a proof that is right and one with a mistake on line 7", () => {
    const [right, wrong] = ["admired", "chain"].map(made);
    if (right.kind !== "proof" || wrong.kind !== "proof") throw new Error("kinds");
    expect(check(right).done).toBe(true);
    expect(
      check(wrong).verdicts.flatMap(({ is }, i) => (is === "good" ? [] : [i + 1])),
    ).toEqual([7]);
  });

  it("have the tables they say", () => {
    const found = ["late-train", "de-morgan", "tautology", "fill-in"].map((id) => {
      const doc = made(id);
      if (doc.kind !== "table") throw new Error("kind");
      const texts =
        doc.mode === "formula" ? [doc.conclusion] : [...doc.premises, doc.conclusion];
      return find(doc.mode, tableOf(texts.map((text) => formulaOf(text)!))).is;
    });
    expect(found).toEqual(["invalid", "same", "always", "always"]);
  });
});
