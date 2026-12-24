// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import {
  acceptsFa,
  canParse,
  compareLanguages,
  emptyGrammar,
  faToGrammar,
  grammarKind,
  grammarTex,
  grammarToFa,
  grammarToPda,
  languageOf,
  leftRecursive,
  llTable,
  membership,
  parseCyk,
  parseLl,
  parseOf,
  parseSlr,
  pdaToGrammar,
  readDoc,
  readGrammar,
  readJflap,
  readWord,
  rewrite,
  runPda,
  search,
  setsOf,
  slrTable,
  treeTikz,
  writeGrammar,
  writeJflapGrammar,
  type FaDoc,
  type Parse,
  type PdaDoc,
  type Rules,
} from "./index.js";

const DOWN = `E → T E'
E' → + T E' | ε
T → F T'
T' → * F T' | ε
F → ( E ) | id`;
const UP = `E → E + T | T
T → T * F | F
F → ( E ) | id`;

const wordOf = (parse: Parse) => {
  const read = (id: number): string[] => {
    const { symbol, children, variable } = parse.nodes[id];
    if (children.length) return children.flatMap(read);
    return symbol && !variable ? [symbol] : [];
  };
  return parse.roots.flatMap(read);
};

/** Every word up to a length. */
function words(terminals: string[], most: number): string[][] {
  let all: string[][] = [[]];
  let last = all;
  for (let i = 0; i < most; i++) {
    last = last.flatMap((word) => terminals.map((symbol) => [...word, symbol]));
    all = all.concat(last);
  }
  return all;
}

const same = (a: Rules, b: Rules, terminals: string[], most = 6) => {
  const [first, second] = [membership(a), membership(b)];
  for (const word of words(terminals, most))
    if (first(word) !== second(word)) return `${word.join(" ")}: ${first(word)}`;
  return true;
};

describe("the text of a grammar", () => {
  it("has one-character symbols, or spaces between longer ones", () => {
    const short = readGrammar("S -> aSb | T'\nT' -> ε");
    expect(short.rules.map(({ right }) => right)).toEqual([
      ["a", "S", "b"],
      ["T'"],
      [],
    ]);
    expect(short.terminals).toEqual(["a", "b"]);
    const long = readGrammar(DOWN);
    expect(long.spaced).toBe(true);
    expect(long.terminals).toEqual(["+", "*", "(", ")", "id"]);
    expect(long.lines).toEqual([0, 1, 1, 2, 3, 3, 4, 4]);
    expect(readGrammar("S → a b", "characters").terminals).toEqual(["a", "b"]);
  });

  it("goes on after a line with a problem, and says which one", () => {
    const { rules, problems } = readGrammar("S → a\nS b\n → c\n  | b\nab → c");
    expect(rules).toHaveLength(2);
    expect(problems).toEqual([
      { line: 1, why: "arrow" },
      { line: 2, why: "left" },
      { line: 4, why: "variable" },
    ]);
  });

  it("reads back what it writes", () => {
    for (const text of [DOWN, UP, "S → \\|S\\A | \\\\ | ε", "Sa → aS\nS → b"]) {
      const grammar = readGrammar(text);
      const again = readGrammar(writeGrammar(grammar));
      expect(again.rules).toEqual(grammar.rules);
      expect(again.variables).toEqual(grammar.variables);
    }
  });

  it("says what kind of grammar it is", () => {
    const kind = (text: string) => grammarKind(readGrammar(text));
    expect(kind("S → abS | A\nA → b | ε")).toBe("right-linear");
    expect(kind("S → Sa | b")).toBe("left-linear");
    expect(kind("S → aSb | ε")).toBe("context-free");
    expect(kind("S → aS | Sb | ε")).toBe("context-free");
    expect(kind("aB → Ba\nB → b")).toBe("unrestricted");
  });

  it("cuts a word into the longest terminals", () => {
    const grammar = readGrammar("S → id S | i | if");
    expect(readWord("id id if i x", grammar)).toEqual(["id", "id", "if", "i", "x"]);
    expect(readWord("ididi", grammar)).toEqual(["id", "id", "i"]);
  });
});

describe("rewriting", () => {
  const grammars = [
    "S → ASA | aB\nA → B | S\nB → b | ε",
    "S → aSb | SS | ε",
    "S → AB | C\nA → a | ε\nB → b | ε\nC → cC\nD → d",
    "S → A\nA → B | aA\nB → S | b | bb",
    "S → aaS | aab | aaa | ε",
    "S → Sa | Ab | b\nA → Sc | Aa | c",
    "S → AS | a\nA → ε | b | S",
    UP,
    DOWN,
  ];
  it.each(grammars)("keeps the language of %s", (text) => {
    const grammar = readGrammar(text);
    const most = grammar.terminals.length > 3 ? 5 : 7;
    for (const how of ["clean", "normal", "recursion", "factor"] as const) {
      const { steps, result } = rewrite(grammar, how);
      for (const step of steps)
        expect(same(grammar, step.after, grammar.terminals, most - 2), step.why).toBe(
          true,
        );
      expect(same(grammar, result, grammar.terminals, most), how).toBe(true);
    }
  });

  it("ends in Chomsky normal form", () => {
    for (const text of grammars) {
      const { result } = rewrite(readGrammar(text), "normal");
      const { rules, variables, start } = result;
      for (const { left, right } of rules) {
        if (!right.length) expect(left).toEqual([start]);
        else if (right.length === 1) expect(variables.has(right[0])).toBe(false);
        else {
          expect(right).toHaveLength(2);
          expect(right.every((symbol) => variables.has(symbol))).toBe(true);
        }
      }
    }
  });

  it("takes left recursion away", () => {
    for (const text of grammars)
      expect(leftRecursive(rewrite(readGrammar(text), "recursion").result).size).toBe(
        0,
      );
    expect(rewrite(readGrammar(DOWN), "recursion").steps).toEqual([]);
    const { result, steps } = rewrite(readGrammar(UP), "recursion");
    expect(steps.map(({ why }) => why)).toEqual(["recursion", "recursion"]);
    expect(llTable(result).conflict).toBeNull();
  });

  it("says that a grammar has no words", () => {
    const { result } = rewrite(readGrammar("S → aS"), "normal");
    expect(result.rules).toEqual([{ left: ["S"], right: ["S"] }]);
    expect(membership(readGrammar("S → aS"))(["a"])).toBe(false);
  });
});

describe("parsing", () => {
  it("finds the first and follow sets", () => {
    const { first, follow, nullable } = setsOf(readGrammar(DOWN));
    expect([...first.get("E")!].sort()).toEqual(["(", "id"]);
    expect([...follow.get("T'")!].sort()).toEqual(["$", ")", "+"]);
    expect([...follow.get("F")!].sort()).toEqual(["$", ")", "*", "+"]);
    expect([...nullable].sort()).toEqual(["E'", "T'"]);
  });

  it("agrees with every other parser on every short word", () => {
    const down = readGrammar(DOWN);
    const up = readGrammar(UP);
    const ll = llTable(down);
    const slr = slrTable(up);
    expect(ll.conflict).toBeNull();
    expect(slr.conflict).toBeNull();
    expect(slr.states).toHaveLength(12);
    const normal = rewrite(up, "normal").result;
    let accepted = 0;
    for (const word of words(up.terminals, 5)) {
      const parses = [
        parseLl(down, ll, word),
        parseSlr(up, slr, word),
        parseCyk(normal, word),
      ];
      const found = search(up, word);
      const right = found.verdict === "accepted";
      if (right) {
        accepted++;
        parses.push(parseOf(up, found.derivation));
        expect(found.other).toBeNull();
      }
      for (const parse of parses) {
        expect(parse.accepted, word.join(" ")).toBe(right);
        if (right) {
          expect(wordOf(parse)).toEqual(word);
          expect(parse.nodes.every((node) => node.done < parse.moments.length)).toBe(
            true,
          );
        }
      }
    }
    expect(accepted).toBe(15);
  });

  it("names the conflict", () => {
    expect(llTable(readGrammar(UP)).conflict).toEqual({
      variable: "E",
      on: "(",
      rules: [0, 1],
    });
    const { conflict } = slrTable(readGrammar("S → S + S | a"));
    expect(conflict?.on).toBe("+");
    expect(conflict?.actions.map((action) => action.do).sort()).toEqual([
      "reduce",
      "shift",
    ]);
  });

  it("finds a second tree when a grammar is ambiguous", () => {
    const grammar = readGrammar("E → E + E | E * E | a");
    const word = readWord("a + a * a", grammar);
    const { derivation, other } = search(grammar, word);
    expect(other).not.toBeNull();
    for (const forms of [derivation, other!]) {
      expect(wordOf(parseOf(grammar, forms))).toEqual(word);
      // Each line follows from the one before it by the rule it names.
      forms.slice(0, -1).forEach(({ symbols, use }, i) => {
        const { left, right } = grammar.rules[use!.rule];
        expect(symbols.toSpliced(use!.at, left.length, ...right)).toEqual(
          forms[i + 1].symbols,
        );
      });
    }
    expect(search(grammar, ["a", "+", "a"]).other).toBeNull();
    // A rule that goes nowhere makes a tree of every size.
    expect(search(readGrammar("S → S | a"), ["a"]).verdict).toBe("accepted");
  });

  it("derives words of a grammar with context", () => {
    const grammar = readGrammar(
      "S → aSBC | aBC\nCB → BC\naB → ab\nbB → bb\nbC → bc\ncC → cc",
    );
    expect(canParse(grammar, "ll")).toBe(false);
    expect(search(grammar, [..."aabbcc"]).verdict).toBe("accepted");
    expect(search(grammar, [..."aabbc"]).verdict).toBe("rejected");
  });

  it("tells a stuck parser where it is", () => {
    const grammar = readGrammar(DOWN);
    const parse = parseLl(grammar, llTable(grammar), ["id", "+"]);
    expect(parse.moments.at(-1)?.act).toEqual({ do: "stuck", on: "$", top: "T" });
    const up = readGrammar(UP);
    const slr = parseSlr(up, slrTable(up), ["id", "id"]);
    expect(slr.moments.at(-1)?.act).toMatchObject({ do: "stuck", on: "id" });
  });
});

describe("grammars and automata", () => {
  const nfa: FaDoc = {
    kind: "fa",
    id: "",
    name: "",
    states: ["q0", "q1", "q2"].map((id, i) => ({
      id,
      name: id,
      x: 0,
      y: 0,
      accept: i > 1,
    })),
    start: "q0",
    transitions: [
      { from: "q0", to: "q0", read: "0" },
      { from: "q0", to: "q0", read: "1" },
      { from: "q0", to: "q1", read: "0" },
      { from: "q1", to: "q2", read: "1" },
      { from: "q2", to: "q0", read: "" },
    ],
    words: [],
  };

  it("turn a finite automaton into a grammar and back", () => {
    const { grammar } = faToGrammar(nfa);
    expect(grammarKind(grammar)).toBe("right-linear");
    const { doc } = grammarToFa(grammar);
    const has = membership(grammar);
    for (const word of words(["0", "1"], 7)) {
      const right = acceptsFa(nfa, word.join(""));
      expect(has(word)).toBe(right);
      expect(acceptsFa(doc, word.join(""))).toBe(right);
    }
  });

  it("read a grammar that grows on the left from its end", () => {
    const grammar = readGrammar("S → Sab | A\nA → Ac | ε | cb");
    const { doc, own } = grammarToFa(grammar);
    expect(own.map((places) => places.length)).toEqual([2, 1, 1, 1, 2]);
    const has = membership(grammar);
    for (const word of words(["a", "b", "c"], 6))
      expect(acceptsFa(doc, word.join("")), word.join("")).toBe(has(word));
  });

  it("turn a grammar into a pushdown automaton, both ways", () => {
    for (const text of ["S → aSb | T'\nT' → cT' | ε", "Z → ZZ | (Z) | a"]) {
      const grammar = readGrammar(text);
      const has = membership(grammar);
      for (const way of ["down", "up"] as const) {
        const { doc } = grammarToPda(grammar, way);
        for (const word of words(grammar.terminals, 4)) {
          const { verdict } = runPda(doc, word.join(""), 3_000);
          // Going down a rule such as Z → ZZ never ends, so a no can stay open.
          if (has(word)) expect(verdict, `${way} ${word.join("")}`).toBe("accepted");
          else expect(verdict).not.toBe("accepted");
        }
      }
    }
  });

  const pda = (acceptBy: PdaDoc["acceptBy"], arrows: string[]): PdaDoc => ({
    kind: "pda",
    id: "",
    name: "",
    acceptBy,
    start: "p",
    states: ["p", "q", "r"].map((id) => ({
      id,
      name: id,
      x: 0,
      y: 0,
      accept: id === "r",
    })),
    transitions: arrows.map((arrow) => {
      const [from, read, pop, push, to] = arrow
        .split(" ")
        .map((s) => (s === "-" ? "" : s));
      return { from, read, pop, push, to };
    }),
    words: [],
  });

  it("turn a pushdown automaton into a grammar", () => {
    for (const doc of [
      pda("state", ["p a - A p", "p - - - q", "q b A - q", "q - Z Z r"]),
      pda("stack", ["p a Z AZ p", "p a A AA p", "p b A - q", "q b A - q", "q - Z - q"]),
      pda("stack", [
        "p a - AB p",
        "p b AB - q",
        "q b AB - q",
        "q - Z - r",
        "r c - - r",
      ]),
      pda("state", ["p a - A p", "p b AA - r", "r a - - r"]),
    ]) {
      const { grammar } = pdaToGrammar(doc);
      const has = membership(grammar);
      for (const word of words(["a", "b", "c"], 6))
        expect(has(word), word.join("")).toBe(
          runPda(doc, word.join("")).verdict === "accepted",
        );
    }
  });

  it("compare languages word by word", () => {
    const of = (text: string) => languageOf(emptyGrammar("", text))!;
    expect(compareLanguages(of("S → aSb | ε"), of("S → aSb | ab | ε"))).toMatchObject({
      same: true,
    });
    expect(compareLanguages(of("S → aSb | ε"), of("S → aSb | ab"))).toEqual({
      same: false,
      word: [],
      by: "first",
    });
    expect(
      compareLanguages(of("S → 0S | 1S | 0A\nA → 1 | 1S"), languageOf(nfa)!),
    ).toMatchObject({ same: true });
    expect(languageOf(emptyGrammar("", "aS → b"))).toBeNull();
  });
});

describe("files with a grammar", () => {
  it("open in JFLAP and come back", () => {
    const grammar = readGrammar("S → aSb | E'\nE' → c | ε");
    const file = writeJflapGrammar(grammar)!;
    expect(file).toContain("<left>S</left>");
    const doc = readJflap(file, "mine");
    expect(doc).toMatchObject({ kind: "grammar", name: "mine", split: "characters" });
    if (doc.kind !== "grammar") return;
    expect(doc.text).toBe("S → aSb\nS → A\nA → c\nA → ε");
    expect(writeJflapGrammar(readGrammar(DOWN))).toBeNull();
  });

  it("are read from a link with only what fits", () => {
    const doc = emptyGrammar("G", DOWN, ["id"]);
    expect(readDoc({ ...doc, picked: 0 })).toMatchObject({ text: DOWN, picked: 0 });
    expect(readDoc({ ...doc, picked: 7, parser: "x", split: 3 })).toMatchObject({
      picked: null,
      parser: "ll",
      split: "auto",
    });
    const conversion = {
      kind: "conversion",
      name: "C",
      to: "normal",
      step: 1,
      source: doc,
    };
    expect(readDoc(conversion)).toMatchObject({ to: "normal", source: { text: DOWN } });
    expect(readDoc({ ...conversion, to: "grammar" })).toBeNull();
  });

  it("are written as LaTeX", () => {
    expect(grammarTex(readGrammar("E → E' id | ε\nE' → +"))).toBe(
      "\\begin{align*}\n  E &\\to E' \\, \\mathtt{id} \\mid \\varepsilon \\\\\n  E' &\\to {+}\n\\end{align*}",
    );
    const grammar = readGrammar("S → aSb | ε");
    const { nodes, roots } = parseOf(grammar, search(grammar, ["a", "b"]).derivation);
    expect(treeTikz(nodes, roots).match(/\\draw/g)).toHaveLength(4);
  });
});
