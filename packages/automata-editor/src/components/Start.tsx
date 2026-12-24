import { t } from "@scholarkit/i18n";
import {
  emptyAutomaton,
  emptyGrammar,
  emptyLSystem,
  type AutomatonDoc,
} from "@scholarkit/automata";
import { PreviewCard } from "@scholarkit/small-app";
import { ArrowRight, FolderOpen } from "lucide-react";
import { useState } from "react";
import { EXAMPLES } from "../lib/examples";
import { expressionProblem } from "../lib/expressions";
import { openExpression, openFile } from "../lib/open-file";
import { useStore } from "../lib/store";
import { KindIcon } from "./KindIcon";
import { Preview } from "./Preview";

/** What someone can start with. */
export type Kind = AutomatonDoc["kind"] | "grammar" | "lsystem";

const KINDS: Array<{
  kind: Kind;
  name: string;
  note: string;
}> = [
  {
    kind: "fa",
    name: t("Finite automaton"),
    note: t("A DFA or NFA to test, convert and compare"),
  },
  {
    kind: "pda",
    name: t("Pushdown automaton"),
    note: t("States with a stack"),
  },
  {
    kind: "tm",
    name: t("Turing machine"),
    note: t("One to five tapes to read and write"),
  },
  {
    kind: "grammar",
    name: t("Grammar"),
    note: t("Rules to parse words with, tree by tree"),
  },
  {
    kind: "lsystem",
    name: t("L-system"),
    note: t("Rules that grow plants and curves"),
  },
];

/** An empty document, named after what it is. */
export const newDoc = (
  kind: Kind,
  name = KINDS.find((own) => own.kind === kind)!.name,
) =>
  kind === "grammar"
    ? emptyGrammar(name)
    : kind === "lsystem"
      ? emptyLSystem(name)
      : emptyAutomaton(kind, name);

/** A button for each kind of document. */
export function StartKinds() {
  const { add } = useStore();
  return (
    <div className="start-kinds">
      {KINDS.map(({ kind, name, note }) => (
        <button key={kind} type="button" onClick={() => add(newDoc(kind))}>
          <KindIcon kind={kind} />
          <b>{name}</b>
          <small>{note}</small>
        </button>
      ))}
    </div>
  );
}

export function StartExamples() {
  const { add } = useStore();
  return (
    <>
      <h2>{t("Examples")}</h2>
      <div className="start-examples">
        {EXAMPLES.map(({ id, name, kind, make }) => (
          <PreviewCard
            key={id}
            className="sk-automata"
            preview={() => <Preview doc={make()} />}
          >
            <button type="button" onClick={() => add(make())}>
              <KindIcon kind={kind} />
              {name}
            </button>
          </PreviewCard>
        ))}
      </div>
    </>
  );
}

export function StartFile() {
  const { add } = useStore();
  return (
    <>
      <h2>{t("From JFLAP")}</h2>
      <button type="button" className="button" onClick={() => void openFile(add)}>
        <FolderOpen aria-hidden />
        {t("Open a .jff file…")}
      </button>
    </>
  );
}

export function StartExpression() {
  const { add } = useStore();
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <>
      <h2>{t("From a regular expression")}</h2>
      <form
        className="flex max-w-md gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          try {
            openExpression(text, text.trim(), add);
          } catch (error) {
            setProblem(expressionProblem(error, text));
          }
        }}
      >
        <input
          className="field math min-w-0 flex-1"
          aria-label={t("Regular expression")}
          placeholder="(0|1)*01"
          value={text}
          maxLength={500}
          spellCheck={false}
          autoCapitalize="none"
          onChange={(event) => {
            setText(event.target.value);
            setProblem(null);
          }}
        />
        <button type="submit" className="button">
          {t("Make an automaton")}
          <ArrowRight aria-hidden />
        </button>
      </form>
      {problem && (
        <p role="alert" className="mt-2 text-[13px] text-destructive">
          {problem}
        </p>
      )}
    </>
  );
}
