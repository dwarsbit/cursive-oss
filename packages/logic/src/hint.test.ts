import { describe, expect, it } from "vitest";
import { check } from "./check.js";
import { show } from "./formula.js";
import { hint, prove } from "./hint.js";
import { emptyProof, type RuleId } from "./model.js";
import { counterexample } from "./models.js";
import { dice, follow, proof, someFormula, unsound, written } from "./testing.js";

const DERIVED: RuleId[] = ["DS", "MT", "DNE", "LEM", "DeM", "CQ"];

function solve(premises: string[], conclusion: string, off: RuleId[] = []) {
  const doc = {
    ...emptyProof("Test"),
    premises,
    conclusion,
    rules: { off, names: {} },
  };
  const { doc: end, end: why } = follow(doc);
  const checked = check(end);
  if (why === "done" && !checked.done) throw new Error("done, but not checked");
  if (unsound(checked) !== null) throw new Error(`unsound:\n${written(end)}`);
  return { why, lines: checked.lines.length, text: `${conclusion}\n${written(end)}` };
}

describe("hints", () => {
  it.each([
    [["P → Q", "R → ¬Q"], "P → ¬R"],
    [[], "P ∨ ¬P"],
    [[], "((P → Q) → P) → P"],
    [["¬(P ∧ Q)"], "¬P ∨ ¬Q"],
    [["P ∨ Q", "¬P"], "Q"],
    [["P ∨ (Q ∧ R)"], "(P ∨ Q) ∧ (P ∨ R)"],
    [["P ↔ Q"], "¬P ↔ ¬Q"],
    [["(P ∧ Q) → R"], "P → (Q → R)"],
    [["P → Q", "¬P → Q"], "Q"],
    [["P", "¬P"], "R"],
  ])("lead from %j to %s", (premises, conclusion) => {
    for (const off of [[], DERIVED]) {
      const { why, text } = solve(premises, conclusion, off);
      expect(why, text).toBe("done");
    }
  });

  it.each([7, 8, 9])(
    "lead to a proof of any argument that has one (%i)",
    (seed) => {
      const roll = dice(seed);
      let tried = 0;
      let longest = 0;
      while (tried < 150) {
        const premises = Array.from({ length: roll(3) }, () => someFormula(roll, 2));
        const conclusion = someFormula(roll, 3);
        if (counterexample(premises, conclusion).world) continue;
        tried++;
        const off = tried % 2 ? DERIVED : [];
        const { why, text, lines } = solve(premises.map(show), show(conclusion), off);
        expect(why, text).toBe("done");
        longest = Math.max(longest, lines);
      }
      expect(longest).toBeLessThan(120);
      // A few seconds alone, and more beside the rest of CI.
    },
    60_000,
  );

  it.each([
    [["∀x(P(x) → Q(x))", "P(a)"], "Q(a)"],
    [["∀x(P(x) → Q(x))", "∀x P(x)"], "∀x Q(x)"],
    [["∃y∀x L(x,y)"], "∀x∃y L(x,y)"],
    [["∀x(P(x) → Q(x))", "∃x P(x)"], "∃x Q(x)"],
    [["¬∃x P(x)"], "∀x¬P(x)"],
    [["∀x¬P(x)"], "¬∃x P(x)"],
    [["¬∀x P(x)"], "∃x¬P(x)"],
    [["∀x(P(x) ∧ Q(x))"], "∀x P(x) ∧ ∀x Q(x)"],
    [["∃x(P(x) ∨ Q(x))"], "∃x P(x) ∨ ∃x Q(x)"],
    [["∃x P(x) ∨ ∃x Q(x)"], "∃x(P(x) ∨ Q(x))"],
    [["a = b", "P(a)"], "P(b)"],
    [[], "∀x x = x"],
    [["∀x∀y(L(x,y) → L(y,x))", "L(a,b)"], "L(b,a)"],
  ])("lead from %j to %s", (premises, conclusion) => {
    for (const off of [[], DERIVED]) {
      const { why, text } = solve(premises, conclusion, off);
      expect(why, text).toBe("done");
    }
  });

  it("say when there is no proof", () => {
    const doc = {
      ...emptyProof("Test"),
      premises: ["P → (Q ∨ R)", "¬Q"],
      conclusion: "R",
    };
    expect(hint(doc)).toMatchObject({ is: "impossible" });
  });

  it("give a reason for a line that has none", () => {
    const doc = proof("Q  ifE 1, 2\nR", ["P → Q", "P", "Q → R"], "R");
    expect(hint(doc)).toMatchObject({ is: "reason", line: 5, rule: "ifE" });
  });
});

describe("a whole proof", () => {
  it("is found, and checks", () => {
    const found = prove({
      ...emptyProof("Test"),
      premises: ["P → Q", "¬Q"],
      conclusion: "¬P",
    });
    expect(found && check(found).done).toBe(true);
  });

  it("isn't there without a valid argument, and gives up in time", () => {
    const doc = { ...emptyProof("Test"), premises: ["P → Q", "Q"], conclusion: "P" };
    expect(prove(doc)).toBeNull();
    const from = Date.now();
    prove(
      {
        ...emptyProof("Test"),
        premises: ["∀x(S(x) → ∃y(B(y) ∧ R(x, y)))"],
        conclusion: "∀x∃y(S(x) → (B(y) ∧ R(x, y)))",
      },
      { time: 300 },
    );
    expect(Date.now() - from).toBeLessThan(1_500);
  });
});
