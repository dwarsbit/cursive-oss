// @vitest-environment happy-dom
import { strToU8, zlibSync } from "fflate";
import { describe, expect, it } from "vitest";
import {
  writeJflapExpression,
  acceptsFa,
  automatonTikz,
  edgesOf,
  fromLink,
  joinSymbols,
  pictureOf,
  readDoc,
  readJflap,
  toDfa,
  toLink,
  toNfa,
  toPdf,
  toSvg,
  readExpression,
  writeJflap,
  type AutomatonDoc,
  type FaDoc,
  type PdaDoc,
  type TmDoc,
} from "./index.js";

const { nfa } = toNfa(readExpression("(0|1)*01"));

const FA = `<?xml version="1.0" encoding="UTF-8" standalone="no"?><!--Created with JFLAP 7.1.--><structure>
	<type>fa</type>
	<automaton>
		<state id="0" name="q0"><x>78.0</x><y>151.0</y><initial/></state>
		<state id="7" name="q1"><x>228.0</x><y>151.0</y><final/></state>
		<transition><from>0</from><to>7</to><read>ab</read></transition>
		<transition><from>7</from><to>7</to><read>[0-9]</read></transition>
		<transition><from>7</from><to>0</to><read/></transition>
	</automaton>
</structure>`;

const TURING = `<structure><type>turing</type><automaton>
  <block id="0" name="q0"><tag>Machine0</tag><x>10</x><y>20</y><initial/></block>
  <block id="1" name="q1"><tag>Machine1</tag><x>110</x><y>20</y><final/></block>
  <transition><from>0</from><to>1</to><read/><write>1</write><move>R</move></transition>
  <Machine0/><Machine1/>
</automaton></structure>`;

describe("JFLAP files", () => {
  it("open with their longer labels taken apart", () => {
    const doc = readJflap(FA, "Mine") as FaDoc;
    expect(doc).toMatchObject({ kind: "fa", name: "Mine", start: "s0" });
    expect(doc.states).toHaveLength(3);
    expect(["ab", "ab42", "a", "ababab7"].map((w) => acceptsFa(doc, w))).toEqual([
      true,
      true,
      false,
      true,
    ]);
  });

  it("open a Turing machine as JFLAP 7 saves it", () => {
    expect(readJflap(TURING, "T")).toMatchObject({
      kind: "tm",
      tapes: 1,
      states: [{ name: "q0" }, { name: "q1", accept: true }],
      transitions: [{ tapes: [{ read: "□", write: "1", move: "R" }] }],
    });
    const nested = TURING.replace(
      "<Machine0/>",
      '<Machine0><state id="0" name="q0"/></Machine0>',
    );
    expect(() => readJflap(nested, "T")).toThrow("blocks");
  });

  it("bring an expression back as it was", () => {
    const expression = "(a|b)*ε|∅c";
    expect(readJflap(writeJflapExpression(expression), "")).toEqual({
      kind: "expression",
      expression,
    });
  });

  it("give an expression, and refuse the rest", () => {
    const re = "<structure><type>re</type><expression>(a+b)*!</expression></structure>";
    expect(readJflap(re, "")).toEqual({ kind: "expression", expression: "(a|b)*ε" });
    expect(() => readJflap("<structure><type>mealy</type></structure>", "")).toThrow(
      "kind",
    );
    expect(() => readJflap("hello", "")).toThrow("format");
  });

  it("come back as they were", () => {
    const pda: PdaDoc = {
      ...nfa,
      kind: "pda",
      acceptBy: "state",
      transitions: nfa.transitions.map((t) => ({ ...t, pop: "<", push: "A&B" })),
    };
    const tm: TmDoc = {
      ...nfa,
      kind: "tm",
      tapes: 2,
      transitions: nfa.transitions.map(({ from, to }) => ({
        from,
        to,
        tapes: [
          { read: "a", write: "□", move: "L" },
          { read: "□", write: "b", move: "S" },
        ],
      })),
    };
    for (const doc of [nfa, pda, tm] as AutomatonDoc[]) {
      const back = readJflap(writeJflap(doc), doc.name) as AutomatonDoc;
      const plain = (d: AutomatonDoc) => {
        const name = new Map(d.states.map((state) => [state.id, state.name]));
        return {
          kind: d.kind,
          start: name.get(d.start!),
          states: d.states.map(({ name, accept = false }) => ({ name, accept })),
          transitions: d.transitions.map((t) => ({
            ...t,
            from: name.get(t.from),
            to: name.get(t.to),
          })),
        };
      };
      expect(plain(back)).toEqual(plain(doc));
    }
  });
});

describe("links", () => {
  it("carry the whole document", () => {
    const { dfa } = toDfa(nfa);
    const back = fromLink(toLink(dfa))!;
    expect({ ...back, id: "" }).toEqual({
      ...dfa,
      id: "",
      states: dfa.states.map(({ accept, ...state }) =>
        accept ? { ...state, accept } : state,
      ),
    });
  });

  it("give nothing for what isn't ours", () => {
    expect(fromLink("not a link")).toBeNull();
    expect(fromLink(toLink(nfa).slice(0, 40))).toBeNull();
    const pack = (text: string) =>
      btoa(String.fromCharCode(...zlibSync(strToU8(text), { level: 9 })));
    expect(fromLink(pack('{"kind":"other"}'))).toBeNull();
    // A small link that unpacks to a lot.
    expect(
      fromLink(pack(`{"kind":"fa","name":"${"a".repeat(4_000_000)}"}`)),
    ).toBeNull();
  });

  it("leave out what doesn't fit", () => {
    expect(
      readDoc({
        kind: "fa",
        name: "x\ny",
        states: [
          { id: "a", name: "q0", x: 1e99, y: "no" },
          { id: "a" },
          3,
          { id: "b>c" },
        ],
        start: "nope",
        transitions: [
          { from: "a", to: "a", read: "01" },
          { from: "a", to: "b", read: "0" },
        ],
        words: ["1", 2],
        bends: { "a>a": 90, "a>b": 1, __proto__: { a: 1 } },
      }),
    ).toMatchObject({
      name: "x y",
      states: [{ id: "a", name: "q0", x: 20000, y: 0 }],
      start: null,
      transitions: [{ from: "a", to: "a", read: "0" }],
      words: ["1", ""],
      bends: { "a>a": 90 },
    });
  });
});

describe("pictures", () => {
  it("keep labels off the states", () => {
    const { dfa } = toDfa(nfa);
    for (const { label } of edgesOf(dfa))
      for (const state of dfa.states)
        expect(Math.hypot(label.x - state.x, label.y - state.y)).toBeGreaterThan(28);
  });

  it("write a run of symbols short", () => {
    expect(joinSymbols(["b", "a", ""])).toBe("ε, a, b");
    expect(joinSymbols([..."0123456789", "x"])).toBe("[0-9], x");
    expect(joinSymbols(["a", "b", "c"])).toBe("a, b, c");
  });

  it("escape what a name can hold", () => {
    const doc = { ...nfa, states: nfa.states.map((s) => ({ ...s, name: '<b>&"' })) };
    const svg = toSvg(pictureOf(doc));
    expect(svg).not.toContain("<b>");
    expect(
      new DOMParser().parseFromString(svg, "image/svg+xml").querySelectorAll("circle"),
    ).toHaveLength(nfa.states.length + 1);
  });

  it("make a PDF whose parts are where it says", () => {
    const file = toPdf(pictureOf(nfa));
    const text = String.fromCharCode(...file);
    const table = Number(/startxref\n(\d+)/.exec(text)![1]);
    expect(text.slice(table, table + 4)).toBe("xref");
    for (const [, place] of text.slice(table).matchAll(/^(\d{10}) 00000 n/gm))
      expect(text.slice(Number(place))).toMatch(/^\d 0 obj\n/);
  });

  it("name states as math in TikZ", () => {
    const tikz = automatonTikz(nfa);
    expect(tikz).toContain("\\node[state, initial] (s0) at (0, ");
    expect(tikz).toContain("{$q_0$}");
    expect(tikz).toMatch(/edge\[loop \w+\] node \{\$0,1\$\}/);
  });
});
