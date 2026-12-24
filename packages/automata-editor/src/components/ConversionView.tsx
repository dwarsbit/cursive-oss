import { toast } from "@scholarkit/small-app";
import { msg, t } from "@scholarkit/i18n";
import {
  choiceIn,
  compareFa,
  emptyAutomaton,
  newId,
  readExpression,
  toNfa,
  TooLarge,
  type ConversionDoc,
  type Doc,
  type FaDoc,
} from "@scholarkit/automata";
import { ChevronLeft, Copy, PencilLine } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { planOf, type Listing, type Rows, type Sight } from "../lib/conversion";
import { expressionProblem } from "../lib/expressions";
import { asName, asWord } from "../lib/math";
import { useStore } from "../lib/store";
import { named } from "../lib/words";
import { Editor } from "./Editor";
import { Expression, Said, Side } from "./Maths";
import { Part, Sheet } from "./Sheet";
import { Note } from "./StepNote";
import { Viewer } from "./Viewer";

/** A conversion: what it starts from, what it makes, and each step in words. */
export function ConversionView({ doc }: { doc: ConversionDoc }) {
  const { change } = useStore();
  const plan = useMemo(() => planOf(doc), [doc]);
  const step = Math.min(doc.step, plan.length);
  const page = useMemo(() => plan.at(step), [plan, step]);
  const go = (to: number) => change({ ...doc, step: to }, "step");
  /** Writing the expression yourself is not kept: it is one line. */
  const [writing, setWriting] = useState(false);
  const { practice } = doc;

  if (practice || writing)
    return (
      <Sheet doc={doc} wide>
        <div className="panes">
          {typeof doc.source === "string" ? (
            <div className="pane">
              <h2>{t("The expression")}</h2>
              <div className="figure is-expression">
                <Expression>{doc.source}</Expression>
              </div>
            </div>
          ) : (
            <Pane sight={plan.at(plan.length).left} title={t("The automaton")} />
          )}
          {practice && (
            <div className="pane">
              <h2>{t("Yours")}</h2>
              <div className="figure is-automaton">
                <Editor
                  doc={practice}
                  label={t("Your automaton")}
                  onChange={(next, key) =>
                    change(
                      { ...doc, practice: next as FaDoc } as Doc,
                      key && `practice-${key}`,
                    )
                  }
                />
              </div>
            </div>
          )}
        </div>
        {practice ? (
          <Practice
            doc={doc}
            practice={practice}
            target={plan.result as FaDoc}
            onStop={() => change({ ...doc, practice: undefined } as Doc)}
          />
        ) : (
          <WriteIt source={doc.source as FaDoc} onStop={() => setWriting(false)} />
        )}
      </Sheet>
    );

  const finished = step === plan.length;
  const practiceNote = practiceText(doc);
  return (
    <Sheet
      doc={doc}
      wide={page.right !== undefined}
      aside={
        practiceNote && (
          <button
            type="button"
            className="button"
            title={practiceNote}
            onClick={() =>
              doc.to === "expression"
                ? setWriting(true)
                : change({ ...doc, practice: emptyAutomaton("fa", doc.name) } as Doc)
            }
          >
            <PencilLine aria-hidden />
            {t("Try it yourself")}
          </button>
        )
      }
    >
      <div className="panes">
        <Pane sight={page.left} />
        {page.right && <Pane sight={page.right} />}
      </div>
      <Note
        lead={
          finished
            ? undefined
            : t("Step {step} of {count}.", { step: step + 1, count: plan.length })
        }
        text={page.text}
        after={
          finished && typeof plan.result === "string" && <Result text={plan.result} />
        }
      >
        <button
          type="button"
          className="button"
          disabled={step === 0}
          onClick={() => go(step - 1)}
        >
          <ChevronLeft aria-hidden />
          {t("Back")}
        </button>
        {finished ? (
          typeof plan.result !== "string" && (
            <OpenResult name={doc.name} result={plan.result} />
          )
        ) : (
          <>
            <button
              type="button"
              className="button is-primary"
              onClick={() => go(step + 1)}
            >
              <span>
                <Said>{page.next}</Said>
              </span>
            </button>
            <button
              type="button"
              className="button is-quiet"
              onClick={() => go(plan.length)}
            >
              {t("Finish")}
            </button>
          </>
        )}
      </Note>
      {page.rows && (
        <Part>
          <Table {...page.rows} />
        </Part>
      )}
    </Sheet>
  );
}

/** What practicing asks for; null for the conversions that only have steps. */
function practiceText(doc: ConversionDoc): string | null {
  switch (doc.to) {
    case "dfa":
      return t("Hide the steps, draw the DFA yourself and check it.");
    case "minimal":
      return t("Hide the steps, draw the smallest DFA yourself and check it.");
    case "expression":
      return t("Hide the steps, write an expression yourself and check it.");
    case "nfa":
      return t("Hide the steps, draw an automaton yourself and check it.");
    default:
      return null;
  }
}

function Pane({
  sight,
  title = sight.title,
}: {
  sight: Sight | Listing;
  title?: string;
}) {
  if ("rules" in sight) return <RulePane {...sight} />;
  return (
    <div className="pane">
      {title && <h2>{title}</h2>}
      <div className="figure is-automaton">
        <Viewer
          states={sight.states}
          edges={sight.edges}
          start={sight.start}
          looks={sight.looks}
          box={sight.box}
          label={title ?? t("The automaton")}
        />
      </div>
    </div>
  );
}

const LOOKS = { new: msg("new"), gone: msg("goes away"), hot: msg("this step") };

function RulePane({ title, spaced, rules }: Listing) {
  const ref = useRef<HTMLOListElement>(null);
  // The rules this step is about are in sight, also in a long list.
  useEffect(() => {
    const list = ref.current;
    const own = list?.querySelector<HTMLElement>("[data-look]");
    if (!list || !own) return;
    const [top, end] = [own.offsetTop, own.offsetTop + own.offsetHeight];
    if (top < list.scrollTop || end > list.scrollTop + list.clientHeight)
      list.scrollTo({ top: top - list.clientHeight / 3, behavior: "smooth" });
  }, [rules]);
  return (
    <div className="pane">
      <h2>{title}</h2>
      <ol className="figure is-rules" ref={ref}>
        {rules.map(({ text, look }, i) => (
          <li key={i} data-look={look}>
            <Side spaced={spaced}>{text}</Side>
            {look && <span className="sr-only">{t(LOOKS[look])}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}

function Result({ text }: { text: string }) {
  return (
    <div className="expression">
      <span className="select-text">
        <Expression>{text}</Expression>
      </span>
      <button
        type="button"
        className="button"
        onClick={() =>
          void navigator.clipboard
            .writeText(text)
            .then(() => toast({ text: t("Copied the expression") }))
        }
      >
        <Copy aria-hidden />
        {t("Copy")}
      </button>
    </div>
  );
}

function OpenResult({
  name,
  result,
}: {
  name: string;
  result: Exclude<Doc, ConversionDoc>;
}) {
  const { add } = useStore();
  return (
    <button
      type="button"
      className="button is-primary"
      onClick={() => add({ ...result, id: newId(), name })}
    >
      {result.kind === "grammar" ? t("Open as a grammar") : t("Open as an automaton")}
    </button>
  );
}

function Table({ head, rows }: Rows) {
  return (
    <div className="table-scroll">
      <table className="table">
        <thead>
          <tr>
            {head.map((cell) => (
              <th key={cell}>
                <Said>{cell}</Said>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ cells, hot, quiet, hotCell }, i) => (
            <tr key={i} data-hot={hot || undefined} data-quiet={quiet || undefined}>
              {cells.map((cell, j) => (
                <td key={j}>
                  {j === hotCell ? (
                    <mark>
                      <Said>{cell}</Said>
                    </mark>
                  ) : (
                    <Said>{cell}</Said>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface Outcome {
  good: boolean;
  text: string;
}

const differs = (word: string, yours: boolean): Outcome => {
  const shown = word ? asWord(word) : named(word);
  return {
    good: false,
    text: yours
      ? t("Not yet: yours accepts {word}, and it should reject it.", {
          word: shown,
        })
      : t("Not yet: yours rejects {word}, and it should accept it.", {
          word: shown,
        }),
  };
};

/** Checks the reader's automaton, and says one thing to look at. */
function checkPractice(doc: ConversionDoc, yours: FaDoc, target: FaDoc): Outcome {
  if (yours.start === null)
    return { good: false, text: t("Not yet: choose a start state first.") };
  const choice = doc.to === "nfa" ? null : choiceIn(yours);
  if (choice) {
    const state = yours.states.find(({ id }) => id === choice.state)?.name ?? "";
    const values = {
      state: asName(state),
      symbol: "symbol" in choice ? asWord(choice.symbol) : "",
    };
    return {
      good: false,
      text:
        choice.why === "empty"
          ? t("Not yet: a DFA has no transitions on ε, and {state} does.", values)
          : t("Not yet: {state} has more than one transition on {symbol}.", values),
    };
  }
  const result = compareFa(yours, target);
  if (!result.same) return differs(result.word, result.by === "first");
  if (doc.to === "minimal" && yours.states.length > target.states.length)
    return {
      good: false,
      text: t(
        "Almost: it accepts the right words, but {count} states are enough. Yours has {own}.",
        { count: target.states.length, own: yours.states.length },
      ),
    };
  return { good: true, text: t("Right: it accepts exactly the same words.") };
}

function Practice({
  doc,
  practice,
  target,
  onStop,
}: {
  doc: ConversionDoc;
  practice: FaDoc;
  target: FaDoc;
  onStop: () => void;
}) {
  /** About the automaton as it was checked: a change makes it out of date. */
  const [checked, setChecked] = useState<{ of: FaDoc; outcome: Outcome } | null>(null);
  const outcome = checked?.of === practice ? checked.outcome : null;
  return (
    <Note
      lead={t("Practice.")}
      text={
        doc.to === "minimal"
          ? t("Draw the smallest DFA that accepts the same words.")
          : doc.to === "dfa"
            ? t("Draw a DFA that accepts the same words.")
            : t("Draw an automaton that accepts the words of the expression.")
      }
      after={outcome && <OutcomeLine {...outcome} />}
    >
      <button
        type="button"
        className="button is-primary"
        disabled={!practice.states.length}
        onClick={() =>
          setChecked({ of: practice, outcome: checkPractice(doc, practice, target) })
        }
      >
        {t("Check")}
      </button>
      <button type="button" className="button" onClick={onStop}>
        {t("Show the steps")}
      </button>
    </Note>
  );
}

function WriteIt({ source, onStop }: { source: FaDoc; onStop: () => void }) {
  const [text, setText] = useState("");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const check = () => {
    try {
      const result = compareFa(toNfa(readExpression(text)).nfa, source);
      setOutcome(
        result.same
          ? { good: true, text: t("Right: it accepts exactly the same words.") }
          : differs(result.word, result.by === "first"),
      );
    } catch (error) {
      setOutcome({
        good: false,
        text:
          error instanceof TooLarge
            ? t("This expression is too large to check.")
            : expressionProblem(error, text),
      });
    }
  };
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        check();
      }}
    >
      <Note
        lead={t("Practice.")}
        text={t("Write an expression for the words this automaton accepts.")}
        after={
          <>
            <input
              autoFocus
              className="field math mt-2.5 w-full"
              aria-label={t("Regular expression")}
              placeholder="(0|1)*01"
              value={text}
              maxLength={500}
              spellCheck={false}
              autoCapitalize="none"
              onChange={(event) => {
                setText(event.target.value);
                setOutcome(null);
              }}
            />
            {outcome && <OutcomeLine {...outcome} />}
          </>
        }
      >
        <button type="submit" className="button is-primary" disabled={!text.trim()}>
          {t("Check")}
        </button>
        <button type="button" className="button" onClick={onStop}>
          {t("Show the steps")}
        </button>
      </Note>
    </form>
  );
}

const OutcomeLine = ({ good, text }: Outcome) => (
  <p role="status" className="outcome mt-2.5" data-good={good || undefined}>
    <Said>{text}</Said>
  </p>
);
