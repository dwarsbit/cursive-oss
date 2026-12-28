import { describe, expect, it } from "vitest";
import {
  acceptsFa,
  alphabet,
  choiceIn,
  compareFa,
  emptyAutomaton,
  minimize,
  pdaChoice,
  runFa,
  runPda,
  runTm,
  shortExpression,
  toDfa,
  tmChoice,
  toExpression,
  toNfa,
  readCell,
  readExpression,
  readOne,
  readSymbols,
  writeExpression,
  writeSymbols,
  written,
  type FaDoc,
  type PdaDoc,
  type TmDoc,
} from "./index.js";

/** "q0 a q1, q1 b q2" with the start first and the accepting states listed. */
function fa(arrows: string, accept: string): FaDoc {
  const doc = emptyAutomaton("fa", "Test") as FaDoc;
  const ids: string[] = [];
  const id = (name: string) => {
    if (!ids.includes(name)) ids.push(name);
    return name;
  };
  doc.transitions = arrows
    .split(", ")
    .filter(Boolean)
    .map((arrow) => {
      const [from, read, to] = arrow.split(" ");
      return { from: id(from), read: read === "ε" ? "" : read, to: id(to) };
    });
  doc.states = ids.map((name) => ({
    id: name,
    name,
    x: 0,
    y: 0,
    accept: accept.split(" ").includes(name),
  }));
  doc.start = ids[0] ?? null;
  return doc;
}

export const endsIn01 = fa("q0 0 q0, q0 1 q0, q0 0 q1, q1 1 q2", "q2");

/** Every word over the symbols up to a length, the shortest first. */
function words(symbols: string, longest: number): string[] {
  const all = [""];
  for (const word of all)
    if (word.length < longest) all.push(...[...symbols].map((c) => word + c));
  return all;
}

/** A repeatable stream of numbers from 0 to 1. */
function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

function randomNfa(next: () => number): FaDoc {
  const size = 1 + Math.floor(next() * 5);
  const pick = () => `q${Math.floor(next() * size)}`;
  const doc = emptyAutomaton("fa", "Random") as FaDoc;
  doc.states = Array.from({ length: size }, (_, i) => ({
    id: `q${i}`,
    name: `q${i}`,
    x: 0,
    y: 0,
    accept: next() < 0.35,
  }));
  doc.start = "q0";
  doc.transitions = Array.from({ length: Math.floor(next() * size * 3) }, () => ({
    from: pick(),
    to: pick(),
    read: ["a", "b", "b", "a", ""][Math.floor(next() * 5)],
  }));
  return doc;
}

describe("finite automata", () => {
  it("follow every arrow at once", () => {
    const run = runFa(endsIn01, "101");
    expect(run.map((set) => [...set].sort())).toEqual([
      ["q0"],
      ["q0"],
      ["q0", "q1"],
      ["q0", "q2"],
    ]);
    expect(
      ["01", "1101", "0110", "111", ""].map((w) => acceptsFa(endsIn01, w)),
    ).toEqual([true, true, false, false, false]);
  });

  it("say why they aren't deterministic", () => {
    expect(choiceIn(endsIn01)).toEqual({ why: "choice", state: "q0", symbol: "0" });
    expect(choiceIn(fa("a ε b", "b"))).toEqual({ why: "empty", state: "a" });
    expect(choiceIn(toDfa(endsIn01).dfa)).toBeNull();
  });

  it("become deterministic one move at a time", () => {
    const { dfa, sets, steps } = toDfa(endsIn01);
    expect(sets).toEqual({ s0: ["q0"], s1: ["q0", "q1"], s2: ["q0", "q2"] });
    expect(dfa.states.map((s) => `${s.name} ${s.note} ${s.accept}`)).toEqual([
      "A {q0} false",
      "B {q0, q1} false",
      "C {q0, q2} true",
    ]);
    expect(steps).toHaveLength(6);
    expect(steps[3]).toMatchObject({ from: "s1", symbol: "1", to: "s2", isNew: true });
  });

  it("get as small as they can", () => {
    // Two copies of the same three states, and one nobody reaches.
    const big = fa(
      "a 0 b, a 1 d, b 0 b, b 1 c, c 0 e, c 1 d, d 0 e, d 1 d, e 0 e, e 1 c, x 0 a",
      "c",
    );
    const { dfa, steps } = minimize(big);
    expect(dfa.states).toHaveLength(3);
    expect(steps[0]).toMatchObject({ why: "unreachable", states: ["x"] });
    expect(compareFa(big, dfa)).toEqual({ same: true });
  });

  it("differ in a shortest word", () => {
    const has01 = fa("p0 1 p0, p0 0 p1, p1 0 p1, p1 1 p2, p2 0 p1, p2 1 p2", "p2");
    expect(compareFa(has01, endsIn01)).toEqual({
      same: false,
      word: "011",
      by: "first",
    });
  });

  it("keep their words through every conversion", () => {
    const next = random(7);
    const all = words("ab", 6);
    for (let i = 0; i < 300; i++) {
      const nfa = randomNfa(next);
      const { dfa } = toDfa(nfa);
      const small = minimize(dfa).dfa;
      const { expression } = toExpression(nfa);
      const text = writeExpression(expression);
      const back = toNfa(readExpression(text)).nfa;
      const wanted = all.filter((word) => acceptsFa(nfa, word));
      for (const [what, doc] of Object.entries({ dfa, small, back }))
        expect({ i, what, text, words: all.filter((w) => acceptsFa(doc, w)) }).toEqual({
          i,
          what,
          text,
          words: wanted,
        });
      expect(compareFa(nfa, small)).toEqual({ same: true });
      expect(choiceIn(small)).toBeNull();
      // Nothing smaller: every two states of the result differ in some word.
      for (const a of small.states)
        for (const b of small.states)
          if (a.id < b.id)
            expect(
              compareFa({ ...small, start: a.id }, { ...small, start: b.id }).same,
            ).toBe(false);
    }
  });
});

describe("expressions", () => {
  const through = (text: string) => writeExpression(readExpression(text));
  it("read the ways textbooks write them", () => {
    expect(through("(0+1)*01")).toBe("(0|1)*01");
    expect(through("(0 ∪ 1)* 0 1")).toBe("(0|1)*01");
    expect(through("a+")).toBe("aa*");
    expect(through("(ab)+|c")).toBe("ab(ab)*|c");
    expect(through("a⁺b")).toBe("aa*b");
    expect(through("a\\+b")).toBe("a\\+b");
    expect(through("λ|∅")).toBe("ε|∅");
    expect(through("ab*")).toBe("ab*");
  });

  it("say where they go wrong", () => {
    const wrong = (text: string) => {
      try {
        readExpression(text);
      } catch (error) {
        const { why, at } = error as { why: string; at: number };
        return `${why} ${at}`;
      }
      return "fine";
    };
    expect(wrong("a(b")).toBe("open 1");
    expect(wrong("ab)")).toBe("close 2");
    expect(wrong("*a")).toBe("repeat 0");
    expect(wrong("a|")).toBe("end 2");
    expect(wrong("")).toBe("end 0");
  });

  it("stay short", () => {
    expect(shortExpression(endsIn01)).toBe("(0|1)*01");
    expect(shortExpression(fa("a 0 b, b 1 a", "a"))).toBe("(01)*");
    expect(shortExpression(fa("a 0 b, b 0 b", "b"))).toBe("00*");
  });
});

const pda = (
  arrows: Array<[string, string, string, string, string]>,
  accept: string,
  acceptBy: "state" | "stack" = "state",
): PdaDoc => {
  const states = [...new Set(arrows.flatMap(([from, , , , to]) => [from, to]))];
  return {
    ...(emptyAutomaton("pda", "Test") as PdaDoc),
    states: states.map((id) => ({
      id,
      name: id,
      x: 0,
      y: 0,
      accept: id === accept,
    })),
    start: states[0],
    transitions: arrows.map(([from, read, pop, push, to]) => ({
      from,
      read,
      pop,
      push,
      to,
    })),
    acceptBy,
  };
};

describe("what someone types on an arrow", () => {
  it("becomes symbols and comes back", () => {
    expect(readSymbols("0, 1")).toEqual(["0", "1"]);
    expect(readSymbols("01")).toEqual(["0", "1"]);
    expect(readSymbols("")).toEqual([""]);
    expect(readSymbols("ε,a")).toEqual(["", "a"]);
    expect(readSymbols("[a-e]x")).toEqual([..."abcdex"]);
    expect(readSymbols("[a")).toEqual(["[", "a"]);
    const odd = [",", " ", "\\", "ε", "a", "[", ""];
    expect(new Set(readSymbols(writeSymbols(odd)))).toEqual(new Set(odd));
    expect([readOne(" a"), readOne("ε"), readOne("ab")]).toEqual(["a", "", "b"]);
    expect([readCell(""), readCell("!a", true), readCell("x1")]).toEqual([
      "□",
      "!a",
      "1",
    ]);
  });
});

describe("pushdown automata", () => {
  const equal = pda(
    [
      ["q0", "a", "", "a", "q0"],
      ["q0", "", "", "", "q1"],
      ["q1", "b", "a", "", "q1"],
      ["q1", "", "Z", "", "q2"],
    ],
    "q2",
  );
  it("keep count on their stack", () => {
    const accepted = words("ab", 6).filter(
      (w) => runPda(equal, w).verdict === "accepted",
    );
    expect(accepted).toEqual(["", "ab", "aabb", "aaabbb"]);
    expect(runPda(equal, "aabb").path.map((m) => m.stack)).toEqual([
      "Z",
      "aZ",
      "aaZ",
      "aaZ",
      "aZ",
      "Z",
      "",
    ]);
    expect(runPda({ ...equal, acceptBy: "stack" }, "ab").verdict).toBe("accepted");
    expect(pdaChoice(equal)?.id).toBe("q0");
  });

  it("stop when they never do", () => {
    const grows = pda([["q0", "", "", "a", "q0"]], "none");
    expect(runPda(grows, "b", 2000).verdict).toBe("unknown");
  });
});

describe("Turing machines", () => {
  // Adds one to a binary number.
  const add: TmDoc = {
    ...(emptyAutomaton("tm", "Add one") as TmDoc),
    states: ["right", "carry", "done"].map((id) => ({
      id,
      name: id,
      x: 0,
      y: 0,
      accept: id === "done",
    })),
    start: "right",
    transitions: [
      ["right", "0", "0", "R", "right"],
      ["right", "1", "1", "R", "right"],
      ["right", "□", "□", "L", "carry"],
      ["carry", "1", "0", "L", "carry"],
      ["carry", "0", "1", "S", "done"],
      ["carry", "□", "1", "S", "done"],
    ].map(([from, read, write, move, to]) => ({
      from,
      to,
      tapes: [{ read, write, move: move as "L" }],
    })),
  };
  it("write on their tape", () => {
    const out = (word: string) => written(runTm(add, word).path.at(-1)!.tapes[0]);
    expect([out("0"), out("1011"), out("111"), out("")]).toEqual([
      "1",
      "1100",
      "1000",
      "1",
    ]);
    expect(tmChoice(add)).toBeNull();
    expect(alphabet(add)).toEqual(["0", "1"]);
  });

  it("copy to a second tape, and see when they loop", () => {
    const both: TmDoc = {
      ...add,
      tapes: 2,
      transitions: [
        {
          from: "right",
          to: "right",
          tapes: [
            { read: "!□", write: "~", move: "R" },
            { read: "~", write: "x", move: "R" },
          ],
        },
        {
          from: "right",
          to: "done",
          tapes: [
            { read: "□", write: "□", move: "S" },
            { read: "□", write: "□", move: "S" },
          ],
        },
      ],
    };
    const run = runTm(both, "abc");
    expect(run.verdict).toBe("accepted");
    expect(run.path.at(-1)!.tapes.map(written)).toEqual(["abc", "xxx"]);
    const still: TmDoc = {
      ...add,
      transitions: [
        { from: "right", to: "right", tapes: [{ read: "~", write: "~", move: "S" }] },
      ],
    };
    expect(runTm(still, "a").verdict).toBe("loops");
    const away: TmDoc = {
      ...add,
      transitions: [
        { from: "right", to: "right", tapes: [{ read: "~", write: "1", move: "R" }] },
      ],
    };
    expect(runTm(away, "", 1000).verdict).toBe("unknown");
  });
});
