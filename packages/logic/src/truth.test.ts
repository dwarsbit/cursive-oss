import { describe, expect, it } from "vitest";
import { formulaOf, show } from "./formula.js";
import { counterexample, isTrue } from "./models.js";
import { dice, someFormula } from "./testing.js";
import { find, repair, steps, tableOf } from "./truth.js";

const table = (...texts: string[]) => tableOf(texts.map((text) => formulaOf(text)!));

describe("truth tables", () => {
  it("find the rows against an argument", () => {
    expect(find("argument", table("P → Q", "P", "Q"))).toEqual({
      is: "valid",
      empty: false,
    });
    expect(find("argument", table("P → Q", "Q", "P"))).toEqual({
      is: "invalid",
      rows: [2],
    });
    expect(find("argument", table("P", "¬P", "Q"))).toEqual({
      is: "valid",
      empty: true,
    });
  });

  it("say what one formula is", () => {
    expect(find("formula", table("P ∨ ¬P")).is).toBe("always");
    expect(find("formula", table("P ∧ ¬P")).is).toBe("never");
    expect(find("formula", table("P ∧ Q"))).toEqual({
      is: "sometimes",
      true: [0],
      false: [1, 2, 3],
    });
  });

  it("compare two", () => {
    expect(find("compare", table("¬(P ∧ Q)", "¬P ∨ ¬Q")).is).toBe("same");
    expect(find("compare", table("P → Q", "Q → P"))).toEqual({
      is: "different",
      rows: [1, 2],
    });
  });

  it("have a column for each part, once", () => {
    const { formulas } = table("(P ∧ Q) → R", "¬(P ∧ Q)");
    expect(steps(formulas, true).map(show)).toEqual(["P ∧ Q", "P ∧ Q → R", "¬(P ∧ Q)"]);
  });

  it("repair an argument with a premise that isn't its conclusion", () => {
    const own = table("P → Q ∨ R", "¬Q", "R");
    const extra = repair(own)!;
    expect(extra).not.toBeNull();
    const again = tableOf([extra, ...own.formulas]);
    expect(find("argument", again)).toEqual({ is: "valid", empty: false });
  });

  it("agree with the search for a counterexample", () => {
    const roll = dice(11);
    for (let i = 0; i < 400; i++) {
      const premises = Array.from({ length: roll(3) }, () => someFormula(roll, 2));
      const conclusion = someFormula(roll, 3);
      const { world } = counterexample(premises, conclusion);
      const found = find("argument", tableOf([...premises, conclusion]));
      expect(found.is).toBe(world ? "invalid" : "valid");
      if (world) {
        expect(premises.every((own) => isTrue(own, world))).toBe(true);
        expect(isTrue(conclusion, world)).toBe(false);
      }
    }
  });

  it("find worlds for arguments with quantifiers", () => {
    const search = (premises: string[], conclusion: string) =>
      counterexample(
        premises.map((text) => formulaOf(text)!),
        formulaOf(conclusion)!,
      ).world;
    expect(search(["∀x∃y L(x,y)"], "∃y∀x L(x,y)")?.size).toBe(2);
    expect(search(["∃x P(x)", "∃x Q(x)"], "∃x(P(x) ∧ Q(x))")).not.toBeNull();
    expect(search(["∃y∀x L(x,y)"], "∀x∃y L(x,y)")).toBeNull();
  });
});
