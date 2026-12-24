import { t } from "@scholarkit/i18n";
import {
  arrange,
  emptyGrammar,
  emptyLSystem,
  newId,
  STACK_START,
  type AutomatonDoc,
  type FaDoc,
  type GrammarDoc,
  type LSystemDoc,
  type Move,
  type PdaDoc,
  type State,
  type TmDoc,
} from "@scholarkit/automata";

/** An example, and the words it accepts and rejects. */
export interface Example {
  id: string;
  name: string;
  kind: AutomatonDoc["kind"] | "grammar" | "lsystem";
  make: () => AutomatonDoc | GrammarDoc | LSystemDoc;
}

const states = (names: string, accept: string, places: number[][] = []): State[] =>
  names.split(" ").map((name, i) => ({
    id: name,
    name,
    x: places[i]?.[0] ?? 0,
    y: places[i]?.[1] ?? 0,
    ...(accept.split(" ").includes(name) ? { accept: true } : {}),
  }));

const fa = (
  name: string,
  own: State[],
  arrows: string,
  words: string[],
  placed = false,
): FaDoc => {
  const doc: FaDoc = {
    kind: "fa",
    id: newId(),
    name,
    states: own,
    start: own[0].id,
    transitions: arrows.split(", ").map((arrow) => {
      const [from, read, to] = arrow.split(" ");
      return { from, to, read };
    }),
    words,
  };
  return placed ? doc : arrange(doc);
};

/** "q0 a,ε>A q0": read a, take nothing, put A. */
const pda = (
  name: string,
  own: State[],
  arrows: string[],
  words: string[],
): PdaDoc => ({
  kind: "pda",
  id: newId(),
  name,
  states: own,
  start: own[0].id,
  acceptBy: "state",
  transitions: arrows.map((arrow) => {
    const [from, what, to] = arrow.split(" ");
    const [, read, pop, push] = /^(.),(.)>(.+)$/u.exec(what)!;
    const text = (part: string) => part.replaceAll("ε", "");
    return { from, to, read: text(read), pop: text(pop), push: text(push) };
  }),
  words,
});

/** "right 1>0,L carry". */
const tm = (name: string, own: State[], arrows: string[], words: string[]): TmDoc => ({
  kind: "tm",
  id: newId(),
  name,
  states: own,
  start: own[0].id,
  tapes: 1,
  transitions: arrows.map((arrow) => {
    const [from, what, to] = arrow.split(" ");
    const [, read, write, move] = /^(.+)>(.),(.)$/u.exec(what)!;
    return { from, to, tapes: [{ read, write, move: move as Move }] };
  }),
  words,
});

const grammar = (
  name: string,
  rules: string[],
  words: string[],
  parser: GrammarDoc["parser"],
): GrammarDoc => ({
  ...emptyGrammar(name, rules.join("\n"), words),
  parser,
  picked: 0,
});

const Z = STACK_START;

export const EXAMPLES: Example[] = [
  {
    id: "ends-in-01",
    name: t("Ends in 01"),
    kind: "fa",
    make: () =>
      fa(
        t("Ends in 01"),
        states("q0 q1 q2", "q2"),
        "q0 0 q0, q0 1 q0, q0 0 q1, q1 1 q2",
        ["01", "1101", "10101", "0110", "111", ""],
      ),
  },
  {
    id: "divisible-by-3",
    name: t("Binary numbers divisible by 3"),
    kind: "fa",
    make: () =>
      fa(
        t("Binary numbers divisible by 3"),
        states("r0 r1 r2", "r0"),
        "r0 0 r0, r0 1 r1, r1 1 r0, r1 0 r2, r2 0 r1, r2 1 r2",
        ["0", "11", "110", "1001", "10", "111"],
      ),
  },
  {
    id: "as-and-bs",
    name: t("As many a’s as b’s after them"),
    kind: "pda",
    make: () =>
      pda(
        t("As many a’s as b’s after them"),
        states("q0 q1 q2", "q2", [
          [120, 240],
          [340, 240],
          [560, 240],
        ]),
        ["q0 a,ε>A q0", "q0 ε,ε>ε q1", "q1 b,A>ε q1", `q1 ε,${Z}>${Z} q2`],
        ["ab", "aabb", "", "aab", "ba"],
      ),
  },
  {
    id: "brackets",
    name: t("Balanced brackets"),
    kind: "pda",
    make: () =>
      pda(
        t("Balanced brackets"),
        states("q0 q1", "q1", [
          [140, 240],
          [400, 240],
        ]),
        [
          "q0 (,ε>( q0",
          "q0 [,ε>[ q0",
          "q0 ),(>ε q0",
          "q0 ],[>ε q0",
          `q0 ε,${Z}>${Z} q1`,
        ],
        ["()", "([])()", "((", "(]"],
      ),
  },
  {
    id: "add-one",
    name: t("Add one to a binary number"),
    kind: "tm",
    make: () =>
      tm(
        t("Add one to a binary number"),
        states("right carry done", "done", [
          [140, 240],
          [390, 240],
          [640, 240],
        ]),
        [
          "right 0>0,R right",
          "right 1>1,R right",
          "right □>□,L carry",
          "carry 1>0,L carry",
          "carry 0>1,S done",
          "carry □>1,S done",
        ],
        ["1011", "111", "0"],
      ),
  },
  {
    id: "a-b-c",
    name: t("As many a’s, b’s and c’s"),
    kind: "tm",
    make: () => ({
      ...tm(
        t("As many a’s, b’s and c’s"),
        states("q0 q1 q2 q3 q4 q5", "q5", [
          [320, 160],
          [560, 160],
          [800, 160],
          [560, 330],
          [120, 290],
          [320, 440],
        ]),
        [
          "q0 a>X,R q1",
          "q1 a>a,R q1",
          "q1 Y>Y,R q1",
          "q1 b>Y,R q2",
          "q2 b>b,R q2",
          "q2 Z>Z,R q2",
          "q2 c>Z,L q3",
          "q3 a>a,L q3",
          "q3 b>b,L q3",
          "q3 Y>Y,L q3",
          "q3 Z>Z,L q3",
          "q3 X>X,R q0",
          "q0 Y>Y,R q4",
          "q4 Y>Y,R q4",
          "q4 Z>Z,R q4",
          "q4 □>□,S q5",
          "q0 □>□,S q5",
        ],
        ["abc", "aabbcc", "", "aabbc", "acb"],
      ),
      bends: { "q3>q3": 90, "q4>q4": 180 },
    }),
  },
  {
    id: "sums",
    name: t("Sums and products"),
    kind: "grammar",
    make: () =>
      grammar(
        t("Sums and products"),
        [
          "E → T E'",
          "E' → + T E' | ε",
          "T → F T'",
          "T' → * F T' | ε",
          "F → ( E ) | id",
        ],
        ["id + id * id", "( id + id ) * id", "id", "id + * id", "( id"],
        "ll",
      ),
  },
  {
    id: "lists",
    name: t("Lists in lists"),
    kind: "grammar",
    make: () =>
      grammar(
        t("Lists in lists"),
        ["S → (L) | x", "L → L,S | S"],
        ["(x,(x,x))", "x", "((x),x)", "(x,)", "()"],
        "slr",
      ),
  },
  {
    id: "ambiguous",
    name: t("Two trees for one sentence"),
    kind: "grammar",
    make: () =>
      grammar(
        t("Two trees for one sentence"),
        [
          "S → NP VP",
          "NP → she | NP PP | the N",
          "VP → V NP | VP PP",
          "PP → with NP",
          "N → man | telescope",
          "V → saw",
        ],
        [
          "she saw the man with the telescope",
          "she saw the man",
          "she saw with the man",
        ],
        "search",
      ),
  },
  {
    id: "a-b-c-grammar",
    name: t("As many a’s, b’s and c’s, unrestricted"),
    kind: "grammar",
    make: () =>
      grammar(
        t("As many a’s, b’s and c’s, unrestricted"),
        ["S → aBSc | abc", "Ba → aB", "Bb → bb"],
        ["aabbcc", "abc", "aabbc"],
        "search",
      ),
  },
  {
    id: "plant",
    name: t("Plant"),
    kind: "lsystem",
    make: () => ({
      ...emptyLSystem(t("Plant"), "X", "X → F+[[X]-X]-F[-FX]+X\nF → FF"),
      rounds: 6,
      heading: 65,
    }),
  },
  {
    id: "bush",
    name: t("Bush that grows by chance"),
    kind: "lsystem",
    make: () => ({
      ...emptyLSystem(
        t("Bush that grows by chance"),
        "F",
        "34% F → F[+F]F[-F]F\n33% F → F[+F]F\n33% F → F[-F]F",
      ),
      rounds: 5,
    }),
  },
  {
    id: "snowflake",
    name: t("Koch snowflake"),
    kind: "lsystem",
    make: () => ({
      ...emptyLSystem(t("Koch snowflake"), "F++F++F", "F → F-F++F-F"),
      angle: 60,
      heading: 60,
    }),
  },
  {
    id: "dragon",
    name: t("Dragon curve"),
    kind: "lsystem",
    make: () => ({
      ...emptyLSystem(t("Dragon curve"), "FX", "X → X+YF+\nY → -FX-Y"),
      rounds: 11,
      angle: 90,
    }),
  },
];
