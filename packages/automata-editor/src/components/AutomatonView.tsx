import { t } from "@scholarkit/i18n";
import { Select } from "@scholarkit/editor/components/Select";
import {
  columnsOf,
  STACK_START,
  type AutomatonDoc,
  type Verdict,
} from "@scholarkit/automata";
import { Maximize2, Minimize2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { setTapes } from "../lib/edit";
import { runOf, verdictOf } from "../lib/run";
import { useStore } from "../lib/store";
import { keepFills, readFills, type View } from "../lib/view";
import { expressionOf } from "../lib/words";
import { Compare } from "./CompareDialog";
import { ConvertView } from "./ConvertView";
import { Editor } from "./Editor";
import { Expression, Name, Word } from "./Maths";
import { Fact, Sheet } from "./Sheet";
import { showSteps, StepNote } from "./StepNote";
import { setOf, TableView } from "./TableView";
import { Words, WordsCard, type WordsProps } from "./Words";

export function AutomatonView({ doc, view }: { doc: AutomatonDoc; view: View }) {
  const { change } = useStore();
  const [fills, setFills] = useState(readFills);
  const setWords = (words: string[]) => change({ ...doc, words });
  const addWord = (word: string) => {
    if (!doc.words.includes(word)) setWords([...doc.words, word]);
  };
  return (
    <Sheet
      doc={doc}
      fills={fills && view === "main"}
      facts={<Facts doc={doc} />}
      aside={
        doc.kind !== "tm" && doc.start !== null && <Compare doc={doc} onAdd={addWord} />
      }
    >
      {view === "table" ? (
        <TableView doc={doc} />
      ) : view === "convert" && doc.kind !== "tm" ? (
        <ConvertView doc={doc} />
      ) : (
        <Diagram
          doc={doc}
          fills={fills}
          onFills={(next) => {
            setFills(next);
            keepFills(next);
          }}
          onWords={setWords}
        />
      )}
    </Sheet>
  );
}

function Diagram({
  doc,
  fills,
  onFills,
  onWords,
}: {
  doc: AutomatonDoc;
  /** The drawing fills the window; otherwise it is a figure on the page. */
  fills: boolean;
  onFills: (fills: boolean) => void;
  onWords: (words: string[]) => void;
}) {
  const { change } = useStore();
  /** The word to step through, by its place in the list. */
  const [picked, setPicked] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [adding, setAdding] = useState(false);
  const figure = useRef<HTMLDivElement>(null);
  const word = picked === null ? undefined : doc.words[picked];

  // What a run depends on: moving a state doesn't run every word again.
  const accepting = doc.states
    .map(({ id, accept }) => `${id}${accept ? "!" : ""}`)
    .join();
  const names = doc.states.map(({ name }) => name).join("\n");
  const by = doc.kind === "pda" ? doc.acceptBy : "";
  /* eslint-disable react-hooks/exhaustive-deps */
  const verdicts = useMemo<Verdict[]>(
    () => (doc.start === null ? [] : doc.words.map((own) => verdictOf(doc, own))),
    [doc.transitions, doc.start, doc.words, accepting, by],
  );
  const run = useMemo(
    () => (word === undefined || doc.start === null ? null : runOf(doc, word)),
    [doc.transitions, doc.start, accepting, names, by, word],
  );
  /* eslint-enable react-hooks/exhaustive-deps */
  const now = run?.at(Math.min(step, run.length));

  const words: WordsProps = {
    words: doc.words,
    verdicts,
    picked: run ? picked : null,
    onPick:
      doc.start === null
        ? undefined
        : (index) => {
            setPicked(index === picked ? null : index);
            setStep(0);
            if (!fills && index !== picked) showSteps(figure.current);
          },
    onChange: (next) => {
      // The picked word stays picked when one before it goes.
      const at = word === undefined ? -1 : next.indexOf(word);
      setPicked(at < 0 ? null : at);
      onWords(next);
    },
    example: doc.kind === "fa" ? "10101" : "aabb",
    show: (own) => <Word>{own}</Word>,
  };

  return (
    <>
      {!fills && <Words {...words} adding={adding} onAdding={setAdding} />}
      <div className="figure is-automaton" ref={figure}>
        <Editor
          doc={doc}
          onChange={change}
          looks={now && { on: now.states, hot: now.edges }}
          label={t("Drawing of {name}", { name: doc.name })}
          fills={fills}
        />
        <button type="button" className="button fill" onClick={() => onFills(!fills)}>
          {fills ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
          {fills ? t("Back to the page") : t("Fill the window")}
        </button>
      </div>
      {fills && <WordsCard {...words} />}
      {run ? (
        <StepNote
          key={`${picked} ${word}`}
          run={run}
          step={Math.min(step, run.length)}
          onStep={setStep}
        />
      ) : (
        doc.states.length > 0 && (
          <p className="figure-hint">
            {doc.start === null
              ? t("Select a state and choose Start to test words with it.")
              : doc.words.length
                ? t("Pick a word to go through it step by step.")
                : t("Add a word to test it.")}
          </p>
        )
      )}
    </>
  );
}

function Facts({ doc }: { doc: AutomatonDoc }) {
  const { change } = useStore();
  const expression = useMemo(() => expressionOf(doc), [doc]);
  const symbols = columnsOf(doc).filter(Boolean);
  return (
    <>
      {doc.kind === "pda" && (
        <>
          <Fact label={t("Accepts a word")}>
            <Select
              aria-label={t("Accepts a word")}
              value={doc.acceptBy}
              options={[
                { value: "state", label: t("In an accepting state") },
                { value: "stack", label: t("With an empty stack") },
              ]}
              onChange={(acceptBy) => change({ ...doc, acceptBy })}
            />
          </Fact>
          <Fact label={t("The stack starts with")}>
            <Word>{STACK_START}</Word>
          </Fact>
        </>
      )}
      {doc.kind === "tm" && (
        <Fact label={t("Tapes")}>
          <Select
            aria-label={t("Tapes")}
            value={String(doc.tapes)}
            options={[1, 2, 3, 4, 5].map((count) => ({
              value: String(count),
              label: String(count),
            }))}
            onChange={(count) => change(setTapes(doc, Number(count)))}
          />
        </Fact>
      )}
      {symbols.length > 0 && (
        <Fact label={t("Symbols")}>
          <Name>{setOf(symbols)}</Name>
        </Fact>
      )}
      {expression &&
        (expression === "∅" ? (
          <Fact label={t("Accepts")}>{t("no words")}</Fact>
        ) : (
          <Fact label={t("Same words as")}>
            <span className="select-text">
              <Expression>{expression}</Expression>
            </span>
          </Fact>
        ))}
    </>
  );
}
