import { t } from "@scholarkit/i18n";
import { Select } from "@scholarkit/editor/components/Select";
import {
  commonStart,
  EPSILON,
  isContextFree,
  leftRecursive,
  readGrammar,
  setsOf,
  withoutRules,
  type Grammar,
  type GrammarConversion,
  type GrammarDoc,
  type Parser,
} from "@scholarkit/automata";
import { Check, Plus } from "lucide-react";
import { useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import { convertGrammar } from "../lib/convert";
import { asSide } from "../lib/math";
import { conflictIn, parseWord, prepare, verdictsOf } from "../lib/parsing";
import { useStore } from "../lib/store";
import type { View } from "../lib/view";
import { grammarProblem, listed } from "../lib/words";
import { Compare } from "./CompareDialog";
import { GrammarConvertView } from "./ConvertView";
import { Said, Side } from "./Maths";
import { Derivation, ParseTable, TableNotes, type ParseTableProps } from "./ParseTable";
import { ParseTree } from "./ParseTree";
import { RulesField, type RulesHandle } from "./RulesField";
import { Sheet } from "./Sheet";
import { showSteps, StepNote } from "./StepNote";
import { Words } from "./Words";

const PARSER_NAMES: Record<Parser, string> = {
  ll: "LL(1)",
  slr: "SLR(1)",
  cyk: "CYK",
  search: t("Brute force"),
};

/** A grammar: its rules and words, and under them a parser at work. */
export function GrammarView({ doc, view }: { doc: GrammarDoc; view: View }) {
  const { change } = useStore();
  const { text, split } = doc;
  const grammar = useMemo(() => readGrammar(text, split), [text, split]);
  const setWords = (words: string[]) => {
    // The picked word stays picked when one before it goes.
    const word = doc.picked === null ? undefined : doc.words[doc.picked];
    const at = word === undefined ? -1 : words.indexOf(word);
    change({ ...doc, words, picked: at < 0 ? null : at });
  };
  return (
    <Sheet
      doc={doc}
      aside={
        grammar.rules.length > 0 &&
        isContextFree(grammar) && (
          <Compare
            doc={doc}
            onAdd={(word) => {
              if (!doc.words.includes(word)) setWords([...doc.words, word]);
            }}
          />
        )
      }
    >
      {view === "convert" ? (
        <GrammarConvertView doc={doc} grammar={grammar} />
      ) : (
        <Parsing doc={doc} grammar={grammar} onWords={setWords} />
      )}
    </Sheet>
  );
}

function Parsing({
  doc,
  grammar,
  onWords,
}: {
  doc: GrammarDoc;
  grammar: Grammar;
  onWords: (words: string[]) => void;
}) {
  const { change, replace } = useStore();
  const [at, setStep] = useState(0);
  /** For an ambiguous word: the second tree instead of the first. */
  const [other, setOther] = useState(false);
  /** The state of an SLR(1) table to show, when no word is being parsed. */
  const [state, setState] = useState(0);
  const [adding, setAdding] = useState(false);
  const rules = useRef<RulesHandle>(null);
  const parse = useRef<HTMLDivElement>(null);
  const { parser } = doc;
  const word = doc.picked === null ? undefined : doc.words[doc.picked];

  const free = isContextFree(grammar);
  const prepared = useMemo(
    () => (grammar.rules.length ? prepare(grammar, parser) : null),
    [grammar, parser],
  );
  const conflict = prepared && conflictIn(prepared);
  const found = useMemo(
    () =>
      word === undefined || !prepared || conflict
        ? null
        : parseWord(grammar, prepared, word, other),
    [grammar, prepared, conflict, word, other],
  );
  const verdicts = useMemo(() => verdictsOf(grammar, doc.words), [grammar, doc.words]);
  const run = typeof found === "string" ? null : found;
  const step = run ? Math.min(at, run.length) : 0;
  const act = run?.acts[step];
  const rule =
    act && (act.do === "expand" || act.do === "reduce") && parser !== "cyk"
      ? act.rule
      : null;
  const fits =
    (parser === "ll" || parser === "slr") && prepared?.parser === parser && !conflict;

  const table: ParseTableProps | null =
    prepared && prepared.parser !== "none" && prepared.parser !== "search"
      ? { grammar, prepared, moments: run?.parse?.moments ?? null, step, word }
      : null;
  const shown = table && <ParseTable {...table} state={state} onState={setState} />;

  return (
    <>
      <Rules doc={doc} grammar={grammar} rule={rule} ref={rules} />
      <Words
        words={doc.words}
        verdicts={verdicts}
        picked={doc.picked}
        onPick={
          grammar.rules.length
            ? (index) => {
                // What is on screen is not a change to the grammar, so not one to undo either.
                replace({ ...doc, picked: index === doc.picked ? null : index });
                setStep(0);
                setOther(false);
                if (index !== doc.picked) showSteps(parse.current);
              }
            : undefined
        }
        onChange={onWords}
        example={grammar.spaced ? "a a b b" : "aabb"}
        show={(own) => <Side spaced={grammar.spaced}>{own}</Side>}
        adding={adding}
        onAdding={setAdding}
      />
      <div className="parse" ref={parse}>
        <div className="figure is-tree">
          {!prepared ? (
            <Message>{t("Write a rule, such as S → a S b.")}</Message>
          ) : prepared.parser === "none" ? (
            <Message>{prepared.why}</Message>
          ) : conflict ? (
            <Conflict
              doc={doc}
              grammar={grammar}
              name={PARSER_NAMES[parser]}
              conflict={conflict}
            />
          ) : typeof found === "string" ? (
            <Message>{found}</Message>
          ) : !run ? (
            <Message>
              {free
                ? t("Pick a word to see its parse tree grow step by step.")
                : t("Pick a word to see how the rules lead to it.")}
            </Message>
          ) : run.parse ? (
            <ParseTree
              parse={run.parse}
              step={step}
              label={t("Parse tree of {word}", { word: word || EPSILON })}
            />
          ) : (
            <Derivation grammar={grammar} forms={run.forms!} step={step} />
          )}
          {run?.ambiguous && (
            <button
              type="button"
              className="button fill"
              onClick={() => {
                setOther(!other);
                setStep(run.length);
              }}
            >
              {other ? t("Show the first tree") : t("Show the second tree")}
            </button>
          )}
        </div>
        <div className="parse-side">
          <div className="segments" role="group" aria-label={t("Parser")}>
            {(Object.keys(PARSER_NAMES) as Parser[]).map((own) => (
              <button
                key={own}
                type="button"
                aria-pressed={own === parser}
                onClick={() => {
                  replace({ ...doc, parser: own });
                  setStep(0);
                  setOther(false);
                }}
              >
                {PARSER_NAMES[own]}
              </button>
            ))}
          </div>
          {fits && (
            <p className="verdict" data-verdict="accepted">
              <Check aria-hidden />
              {t("This grammar is {parser}", { parser: PARSER_NAMES[parser] })}
            </p>
          )}
          {parser === "ll" && shown}
          {table && <TableNotes {...table} state={state} />}
          {prepared?.parser === "search" &&
            (run?.parse ? (
              <Derivation grammar={grammar} forms={run.forms!} step={step} />
            ) : (
              <p className="table-empty">
                {t(
                  "Brute force tries every rule in every place until the word is there. It works with every grammar, but a long word can take long.",
                )}
              </p>
            ))}
        </div>
      </div>
      {run && (
        <StepNote
          key={`${parser} ${other} ${word}`}
          run={run}
          step={step}
          onStep={setStep}
        />
      )}
      {parser !== "ll" && shown && <div className="part">{shown}</div>}
      <div className="dock is-writing" role="toolbar" aria-label={t("Writing tools")}>
        <button type="button" onClick={() => rules.current?.addRule()}>
          <Plus aria-hidden />
          <span>{t("Rule")}</span>
        </button>
        <button type="button" onClick={() => setAdding(true)}>
          <Plus aria-hidden />
          <span>{t("Word")}</span>
        </button>
        <hr />
        {[
          { text: " → ", label: t("Insert an arrow") },
          { text: " | ", label: t("Insert “or”") },
          { text: EPSILON, label: t("Insert the empty word") },
        ].map(({ text, label }) => (
          <button
            key={text}
            type="button"
            className="key math"
            aria-label={label}
            title={label}
            // The field keeps the focus, and its caret.
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => rules.current?.insert(text)}
          >
            {text.trim()}
          </button>
        ))}
        <hr />
        <Select
          aria-label={t("Symbols")}
          title={t("How the rules are cut into symbols")}
          value={doc.split}
          options={[
            { value: "auto", label: t("Symbols: automatic") },
            { value: "characters", label: t("Each character is a symbol") },
            { value: "spaces", label: t("Spaces between symbols") },
          ]}
          onChange={(split) => change({ ...doc, split })}
        />
      </div>
    </>
  );
}

function Rules({
  doc,
  grammar,
  rule,
  ref,
}: {
  doc: GrammarDoc;
  grammar: Grammar;
  /** The rule a step uses. */
  rule: number | null;
  ref: Ref<RulesHandle>;
}) {
  const { change } = useStore();
  const lines = doc.text.split("\n");
  /** For each line the numbers of its rules, as the parsers call them. */
  const numbers = lines.map((_, line) => {
    const first = grammar.lines.indexOf(line);
    const last = grammar.lines.lastIndexOf(line);
    if (first < 0) return "";
    return first === last ? String(first + 1) : `${first + 1}–${last + 1}`;
  });
  const missing = withoutRules(grammar);
  const columns = useMemo(() => setColumns(grammar), [grammar]);
  const show = (text: string) => <Side spaced={grammar.spaced}>{text}</Side>;

  return (
    <section aria-label={t("Rules")}>
      <RulesField
        ref={ref}
        doc={doc}
        text={doc.text}
        onChange={(text, key) => change({ ...doc, text }, key)}
        numbers={numbers}
        hot={rule === null ? null : grammar.lines[rule]}
        bad={new Set(grammar.problems.map(({ line }) => line))}
        placeholder={`S → a S b | ${EPSILON}`}
        show={show}
        columns={columns.map(({ title, sets }) => ({
          title,
          cells: lines.map((_, line) => {
            const set = sets.get(line);
            return set && <Side spaced>{set}</Side>;
          }),
        }))}
      />
      {grammar.problems.length > 0 ? (
        <p role="alert" className="outcome mt-3">
          {grammarProblem(grammar.problems[0])}
        </p>
      ) : (
        missing.length > 0 && (
          <p className="mt-3 text-muted-foreground">
            <Said>
              {t("There is no rule for {variables}, so nothing comes from it.", {
                variables: listed(missing.map(asSide(true))),
              })}
            </Said>
          </p>
        )
      )}
    </section>
  );
}

/** First and follow of each variable, on the line where its first rule is. */
function setColumns(
  grammar: Grammar,
): Array<{ title: string; sets: Map<number, string> }> {
  if (!grammar.rules.length || !isContextFree(grammar)) return [];
  const { nullable, first, follow } = setsOf(grammar);
  const firsts = new Map<number, string>();
  const follows = new Map<number, string>();
  const seen = new Set<string>();
  grammar.rules.forEach(({ left: [variable] }, i) => {
    const line = grammar.lines[i];
    if (seen.has(variable)) return;
    seen.add(variable);
    firsts.set(
      line,
      [
        ...(first.get(variable) ?? []),
        ...(nullable.has(variable) ? [EPSILON] : []),
      ].join(" "),
    );
    follows.set(line, [...(follow.get(variable) ?? [])].join(" "));
  });
  return [
    { title: t("First"), sets: firsts },
    { title: t("Follow"), sets: follows },
  ];
}

const Message = ({ children }: { children: ReactNode }) => (
  <p className="figure-message">{children}</p>
);

/** Why a parser can't work with the grammar, and what could help. */
function Conflict({
  doc,
  grammar,
  name,
  conflict,
}: {
  doc: GrammarDoc;
  grammar: Grammar;
  name: string;
  conflict: string;
}) {
  const { add, replace } = useStore();
  const recursive = doc.parser === "ll" ? [...leftRecursive(grammar)] : [];
  const shared = doc.parser === "ll" && !recursive.length ? commonStart(grammar) : null;
  const to: GrammarConversion | null = recursive.length
    ? "recursion"
    : shared
      ? "factor"
      : null;
  return (
    <div className="figure-message">
      <b>{t("This grammar isn’t {parser}", { parser: name })}</b>
      <p>
        <Said>{conflict}</Said>
      </p>
      <p>
        <Said>
          {recursive.length
            ? t("{variable} can begin with itself, which this parser can’t handle.", {
                variable: asSide(true)(recursive[0]),
              })
            : shared
              ? t("Rules of {variable} begin with the same symbol.", {
                  variable: asSide(true)(shared.variable),
                })
              : t("CYK and Brute force work with every grammar like this one.")}
        </Said>
      </p>
      <div className="mt-4 flex justify-center gap-2">
        {to && (
          <button
            type="button"
            className="button is-primary"
            onClick={() => convertGrammar(doc, to, add)}
          >
            {to === "recursion"
              ? t("Remove left recursion")
              : t("Factor out the shared start")}
          </button>
        )}
        <button
          type="button"
          className="button"
          onClick={() => replace({ ...doc, parser: "cyk" })}
        >
          {t("Use CYK")}
        </button>
      </div>
    </div>
  );
}
