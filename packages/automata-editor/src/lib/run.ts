import { t } from "@scholarkit/i18n";
import {
  BLANK,
  edgeKey,
  runFa,
  runPda,
  runTm,
  symbols,
  type AutomatonDoc,
  type Verdict,
} from "@scholarkit/automata";
import { asName, asWord } from "./math";
import { listed } from "./words";

export interface Cell {
  symbol: string;
  look: "read" | "now" | "next";
}

/** A row of cells under the drawing: the word, a stack or a tape. */
export interface Row {
  label?: string;
  cells: Cell[];
}

/** What happens in a step, in words; the lead says how far it is. */
export interface Telling {
  lead?: string;
  text: string;
}

/** One moment of a run, to draw. */
export interface Moment extends Telling {
  states: ReadonlySet<string>;
  /** The arrows just followed, by `edgeKey`. */
  edges: ReadonlySet<string>;
  rows: Row[];
}

/** Steps to go through under the drawing. */
export interface Playable {
  verdict: Verdict;
  /** How many steps there are; `at` takes 0 to here. */
  length: number;
  at: (index: number) => Pick<Moment, "rows" | "lead" | "text">;
}

export interface Run extends Playable {
  at: (index: number) => Moment;
}

/** Whether an automaton accepts a word. */
export function verdictOf(doc: AutomatonDoc, word: string): Verdict {
  if (doc.kind === "pda") return runPda(doc, word).verdict;
  if (doc.kind === "tm") return runTm(doc, word).verdict;
  const end = runFa(doc, word).at(-1)!;
  return doc.states.some((state) => state.accept && end.has(state.id))
    ? "accepted"
    : "rejected";
}

export function verdictLabel(verdict: Verdict): string {
  switch (verdict) {
    case "accepted":
      return t("Accepted");
    case "rejected":
      return t("Rejected");
    case "loops":
      return t("Never stops");
    case "unknown":
      return t("Still running");
  }
}

export function runOf(doc: AutomatonDoc, word: string): Run {
  const name = new Map(doc.states.map((state) => [state.id, asName(state.name)]));
  const accepts = new Set(doc.states.filter((s) => s.accept).map((s) => s.id));
  const inputRow = (read: number): Row => ({
    cells: symbols(word).map((symbol, i) => ({
      symbol,
      look: i < read ? "read" : i === read ? "now" : "next",
    })),
  });
  const progress = (read: number) =>
    t("Read {read} of {count}.", { read, count: symbols(word).length });

  if (doc.kind === "fa") {
    const sets = runFa(doc, word);
    const chars = symbols(word);
    const verdict = verdictOf(doc, word);
    // Once no state is left, the rest of the word can't change that.
    const dead = sets.findIndex((set) => set.size === 0);
    const length = dead < 0 ? chars.length : dead;
    return {
      verdict,
      length,
      at: (index) => {
        const here = sets[index];
        const before = sets[index - 1];
        const edges = new Set(
          doc.transitions
            .filter(
              ({ from, to, read }) =>
                here.has(to) &&
                ((read === "" && here.has(from)) ||
                  (read === chars[index - 1] && before?.has(from))),
            )
            .map(({ from, to }) => edgeKey(from, to)),
        );
        const states = listed([...here].map((id) => name.get(id) ?? id));
        let text = here.size
          ? t("In {states}.", { states })
          : t("No transition on {symbol}: rejected.", {
              symbol: asWord(chars[index - 1] ?? ""),
            });
        if (index === chars.length && here.size) {
          const accepting = [...here].filter((id) => accepts.has(id));
          text = accepting.length
            ? t("Accepted: {states} accepts.", {
                states: listed(accepting.map((id) => name.get(id) ?? id)),
              })
            : here.size === 1
              ? t("Rejected: {states} doesn’t accept.", { states })
              : t("Rejected: {states} don’t accept.", { states });
        }
        return {
          states: here,
          edges,
          rows: [inputRow(index)],
          ...(chars.length ? { lead: progress(index) } : {}),
          text,
        };
      },
    };
  }

  const ending = (verdict: Verdict, state: string) => {
    switch (verdict) {
      case "accepted":
        return doc.kind === "pda" && doc.acceptBy === "stack"
          ? t("Accepted: the word is read and the stack is empty.")
          : t("Accepted: {states} accepts.", { states: state });
      case "loops":
        return t("It repeats itself from here, so it never stops.");
      case "unknown":
        return t("We stopped here. It could go on forever.");
      case "rejected":
        return doc.kind === "pda"
          ? t("Rejected: this is as far as it gets.")
          : t("Rejected: no transition goes on from {state}.", { state });
    }
  };

  if (doc.kind === "pda") {
    const { verdict, path } = runPda(doc, word);
    const length = Math.max(0, path.length - 1);
    return {
      verdict,
      length,
      at: (index) => {
        const { state, read, stack, by } = path[index] ?? path[0];
        const t1 = by === null ? null : doc.transitions[by];
        const label = name.get(state) ?? state;
        return {
          states: new Set([state]),
          edges: new Set(t1 ? [edgeKey(t1.from, t1.to)] : []),
          rows: [
            inputRow(read),
            {
              label: t("Stack"),
              cells: symbols(stack).map((symbol, i) => ({
                symbol,
                look: i === 0 ? "now" : "next",
              })),
            },
          ],
          ...(index === length
            ? { text: ending(verdict, label) }
            : { lead: progress(read), text: t("In {states}.", { states: label }) }),
        };
      },
    };
  }

  const { verdict, path } = runTm(doc, word);
  const length = Math.max(0, path.length - 1);
  return {
    verdict,
    length,
    at: (index) => {
      const { state, tapes, by } = path[index] ?? path[0];
      const t1 = by === null ? null : doc.transitions[by];
      const label = name.get(state) ?? state;
      return {
        states: new Set([state]),
        edges: new Set(t1 ? [edgeKey(t1.from, t1.to)] : []),
        rows: tapes.map(({ cells, head }, tape) => {
          // A window on the tape that keeps the head in it.
          const wide = 15;
          const from = Math.max(0, Math.min(head - 7, cells.length - wide));
          return {
            ...(tapes.length > 1
              ? { label: t("Tape {number}", { number: tape + 1 }) }
              : {}),
            cells: Array.from({ length: Math.max(wide, 0) }, (_, i): Cell => ({
              symbol: cells[from + i] ?? BLANK,
              look: from + i === head ? "now" : "next",
            })),
          };
        }),
        ...(index === length
          ? { text: ending(verdict, label) }
          : {
              lead: t("Step {step} of {count}.", { step: index, count: length }),
              text: t("In {states}.", { states: label }),
            }),
      };
    },
  };
}
