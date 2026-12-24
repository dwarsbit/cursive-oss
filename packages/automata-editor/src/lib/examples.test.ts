import {
  drawingOf,
  isAutomaton,
  readDoc,
  readGrammar,
  readLSystem,
  type AutomatonDoc,
} from "@scholarkit/automata";
import { describe, expect, it } from "vitest";
import { EXAMPLES } from "./examples";
import { plain } from "./math";
import { conflictIn, parseWord, prepare, verdictsOf } from "./parsing";
import { runOf, verdictOf } from "./run";

const ACCEPTED: Record<string, string[]> = {
  "ends-in-01": ["01", "1101", "10101"],
  "divisible-by-3": ["0", "11", "110", "1001"],
  "as-and-bs": ["ab", "aabb", ""],
  brackets: ["()", "([])()"],
  "add-one": ["1011", "111", "0"],
  "a-b-c": ["abc", "aabbcc", ""],
  sums: ["id + id * id", "( id + id ) * id", "id"],
  lists: ["(x,(x,x))", "x", "((x),x)"],
  ambiguous: ["she saw the man with the telescope", "she saw the man"],
  "a-b-c-grammar": ["aabbcc", "abc"],
};

const AUTOMATA = EXAMPLES.map(({ make }) => make()).filter(isAutomaton);

describe("examples", () => {
  it.each(EXAMPLES)("$name does what it should", ({ id, make }) => {
    const doc = make();
    if (doc.kind === "lsystem") {
      expect({ ...readDoc(JSON.parse(JSON.stringify(doc))), id: "" }).toEqual({
        ...doc,
        id: "",
      });
      expect(readLSystem(doc).problems).toEqual([]);
      expect(drawingOf(doc)).toMatchObject({ rounds: doc.rounds });
      return expect(drawingOf(doc).lines).toBeGreaterThan(100);
    }
    const verdicts = isAutomaton(doc)
      ? doc.words.map((word) => verdictOf(doc, word))
      : verdictsOf(readGrammar(doc.text, doc.split), doc.words);
    expect(doc.words.filter((_, i) => verdicts[i] === "accepted")).toEqual(
      ACCEPTED[id],
    );
    // As kept in the browser and in a link: nothing gets lost.
    expect({ ...readDoc(JSON.parse(JSON.stringify(doc))), id: "" }).toEqual({
      ...doc,
      id: "",
      ...(isAutomaton(doc) && { bends: doc.bends ?? {} }),
    });
  });

  it("say what happens at every step", () => {
    for (const doc of AUTOMATA) {
      for (const word of [...doc.words, "x"]) {
        const run = runOf(doc, word);
        for (let i = 0; i <= run.length; i++) expect(run.at(i).text).not.toBe("");
      }
    }
    const run = runOf(EXAMPLES[0].make() as AutomatonDoc, "10");
    const { lead, text } = run.at(1);
    expect([lead, plain(text)]).toEqual(["Read 1 of 2.", "In q0."]);
    expect(plain(run.at(2).text)).toBe("Rejected: q0 and q1 don’t accept.");
  });

  it("say what each parser does at every step", () => {
    for (const { make } of EXAMPLES) {
      const doc = make();
      if (doc.kind !== "grammar") continue;
      const grammar = readGrammar(doc.text, doc.split);
      for (const parser of ["ll", "slr", "cyk", "search"] as const) {
        const prepared = prepare(grammar, parser);
        // The parser an example opens with can work with it.
        if (parser === doc.parser) expect(conflictIn(prepared)).toBeNull();
        if (conflictIn(prepared)) continue;
        const verdicts = verdictsOf(grammar, doc.words);
        doc.words.forEach((word, i) => {
          const run = parseWord(grammar, prepared, word);
          if (typeof run === "string") return expect(run).not.toBe("");
          expect(run.verdict).toBe(verdicts[i]);
          for (let step = 0; step <= run.length; step++) {
            expect(plain(run.at(step).text)).not.toMatch(/undefined|\{|\}|^$/);
            expect(run.acts[step]).toBeDefined();
          }
        });
      }
    }
  });
});
