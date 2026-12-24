import {
  compareFa,
  compareLanguages,
  emptyGrammar,
  languageOf,
  newId,
  readExpression,
  toNfa,
  type ConversionDoc,
  type FaDoc,
  type GrammarDoc,
  type PdaDoc,
} from "@scholarkit/automata";
import { describe, expect, it } from "vitest";
import { planOf } from "./conversion";
import { plain } from "./math";
import { EXAMPLES } from "./examples";

const source = EXAMPLES[0].make() as FaDoc;
const conversion = (to: ConversionDoc["to"], from: ConversionDoc["source"] = source) =>
  ({
    kind: "conversion",
    id: newId(),
    name: "",
    to,
    source: from,
    step: 0,
  }) as ConversionDoc;

describe("conversions", () => {
  it("say what every step of a DFA does", () => {
    const plan = planOf(conversion("dfa"));
    expect(plan.length).toBe(6);
    expect(plain(plan.at(3).text)).toBe(
      "From B, which stands for {q0, q1}, on 1: q0 goes to q0 and q1 goes to q2. Together that is {q0, q2}, which is new: call it C. It accepts, because of q2.",
    );
    expect(plan.at(3).next).toBe("Add this state");
    expect(plan.at(3).rows?.rows.map(({ cells }) => cells.map(plain))).toEqual([
      ["A {q0}", "B", "A"],
      ["B {q0, q1}", "B", "C"],
      ["C {q0, q2}", "?", "?"],
    ]);
    expect(plan.at(6).text).toBe(
      "Done. The DFA has 3 states and accepts the same words.",
    );
  });

  it("draw every step, and end in the same words", () => {
    const small = planOf(conversion("dfa")).result as FaDoc;
    for (const doc of [
      conversion("dfa"),
      conversion("minimal", small),
      conversion("expression"),
      conversion("nfa", "(ab|c)*∅|a+"),
    ]) {
      const plan = planOf(doc);
      for (let i = 0; i <= plan.length; i++) {
        const { left, right, text, next } = plan.at(i);
        expect(text).not.toBe("");
        expect(next === "").toBe(i === plan.length);
        for (const sight of [left, right])
          for (const edge of sight && "edges" in sight ? sight.edges : [])
            expect(Number.isFinite(edge.label.x + edge.label.y)).toBe(true);
      }
      const { result } = plan;
      const made =
        typeof result === "string"
          ? toNfa(readExpression(result)).nfa
          : (result as FaDoc);
      const wanted =
        typeof doc.source === "string"
          ? toNfa(readExpression(doc.source)).nfa
          : (doc.source as FaDoc);
      expect(compareFa(made, wanted)).toEqual({ same: true });
    }
  });

  it("rewrite a grammar, and keep its words", () => {
    const sums = emptyGrammar(
      "",
      "E → E + T | T\nT → T * F | F | T * a\nF → ( E ) | a | ε",
    );
    const linear = emptyGrammar("", "S → 0S | 1A | ε\nA → 01S | 1");
    const fa = EXAMPLES.find(({ id }) => id === "divisible-by-3")!.make() as FaDoc;
    const pda = EXAMPLES.find(({ id }) => id === "as-and-bs")!.make() as PdaDoc;
    for (const doc of [
      ...(["clean", "normal", "recursion", "factor", "pda-ll", "pda-lr"] as const).map(
        (to) => conversion(to, sums),
      ),
      ...(["fa", "pda-ll", "pda-lr"] as const).map((to) => conversion(to, linear)),
      conversion("grammar", fa),
      conversion("grammar", pda),
    ]) {
      const plan = planOf(doc);
      expect(plan.length).toBeGreaterThan(0);
      for (let i = 0; i <= plan.length; i++) {
        const { left, right, text, next } = plan.at(i);
        expect(plain(text)).not.toMatch(/undefined|\{|\}|^$/);
        expect(next === "").toBe(i === plan.length);
        for (const side of [left, right])
          if (side && "rules" in side)
            for (const { text: rule } of side.rules) expect(rule).toContain("→");
      }
      const same = compareLanguages(
        languageOf(doc.source as FaDoc | GrammarDoc)!,
        languageOf(plan.result as FaDoc | GrammarDoc)!,
        1_000,
        300,
      );
      expect([doc.to, same.same]).toEqual([doc.to, true]);
    }
  });
});
