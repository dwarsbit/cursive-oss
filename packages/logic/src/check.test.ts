import { describe, expect, it } from "vitest";
import { check, type Problem } from "./check.js";
import { proof } from "./testing.js";

const problem = (
  text: string,
  premises: string[],
  conclusion = "Q",
): Problem | null => {
  const { verdicts } = check(proof(text, premises, conclusion));
  const last = verdicts.at(-1)!;
  return last.is === "bad" ? last.problem : null;
};

describe("checking a proof", () => {
  it("accepts one that is right", () => {
    const text = `
      | P  AS
      | Q  ifE 1, 3
      | ¬Q  AS
      | ⊥  notE 5, 4
      P → Q  ifI 3–4`;
    const own = check(proof(text, ["P → Q", "R"], "P → Q"));
    expect(own.verdicts.filter(({ is }) => is === "good").length).toBeGreaterThan(3);

    const contrapositive = `
      | ¬Q  AS
      | | P  AS
      | | Q  ifE 1, 3
      | | ⊥  notE 2, 4
      | ¬P  notI 3–5
      ¬Q → ¬P  ifI 2–6`;
    expect(check(proof(contrapositive, ["P → Q"], "¬Q → ¬P")).done).toBe(true);
  });

  it("takes other names for a rule", () => {
    expect(check(proof("Q  →E 1, 2", ["P → Q", "P"], "Q")).done).toBe(true);
    expect(check(proof("Q  ->E 1, 2", ["P → Q", "P"], "Q")).done).toBe(true);
  });

  it.each([
    ["Q ∧  andI 1, 2", "formula"],
    ["Q  magic 1", "unknown-rule"],
    ["Q  ifE 1", "cites"],
    ["Q  ifE 1, x", "unreadable-cite"],
    ["Q  ifE 1, 9", "no-line"],
    ["Q  ifE 1, 3", "later"],
    ["R  ifE 1, 2", "gives"],
    ["R  ifE 2, 1", "gives"],
    ["Q  andE 1", "shape"],
    ["| R  AS\nR  R 3", "closed"],
    ["| R  AS\n| Q  ifE 1, 2\nR → Q  ifI 3–3", "no-subproof"],
    ["| R  AS\n| R → R  ifI 3–3", "still-open"],
  ])("says what is wrong with %j", (text, why) => {
    expect(problem(text, ["P → Q", "P"])?.why).toBe(why);
  });

  it("only takes a rule that is on", () => {
    const doc = proof("¬P  MT 1, 2", ["P → Q", "¬Q"], "¬P");
    expect(check(doc).done).toBe(true);
    doc.rules.off = ["MT"];
    expect(check(doc).verdicts[2]).toEqual({
      is: "bad",
      problem: { why: "rule-off", rule: "MT" },
    });
  });

  it("keeps a name free that has to stand for anyone", () => {
    expect(problem("∀x P(x)  allI 1", ["P(a)"], "∀x P(x)")?.why).toBe("name-open");
    expect(
      problem("∀x L(x,a)  allI 1", ["∀x L(x,x)", "L(a,a)"], "P")?.why,
    ).toBeDefined();
    expect(
      problem("| P(a)  AS\n| P(a)  R 2\nP(a)  someE 1, 2–3", ["∃x P(x)"], "P(a)")?.why,
    ).toBe("name-left");
    const fine = `
      | P(a)  AS
      | Q(a)  allE 2
      | ∃x Q(x)  someI 4
      ∃x Q(x)  someE 1, 3–5`;
    expect(check(proof(fine, ["∃x P(x)", "∀x Q(x)"], "∃x Q(x)")).done).toBe(true);
  });
});
