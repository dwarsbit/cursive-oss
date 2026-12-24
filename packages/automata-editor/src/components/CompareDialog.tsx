import { msg, t, tn } from "@scholarkit/i18n";
import { rich } from "@scholarkit/i18n/react";
import { BUTTON, Dialog, PRIMARY_BUTTON } from "@scholarkit/editor/components/Dialog";
import { Select } from "@scholarkit/editor/components/Select";
import {
  compareFa,
  compareLanguages,
  isContextFree,
  languageOf,
  readGrammar,
  readExpression,
  toNfa,
  TooLarge,
  type Doc,
  type LanguageDoc,
} from "@scholarkit/automata";
import { Scale } from "lucide-react";
import { useState } from "react";
import { expressionProblem } from "../lib/expressions";
import { useStore } from "../lib/store";
import { named } from "../lib/words";

const EXPRESSION = "expression";

/** Without `upTo` it is certain that the words are the same. */
type Result =
  { same: true; upTo?: number } | { same: false; word: string; by: "first" | "second" };

/** Whether a document says which words it accepts, so another can be compared with it. */
const hasLanguage = (doc: Doc): doc is LanguageDoc => {
  if (doc.kind === "fa" || doc.kind === "pda") return doc.start !== null;
  if (doc.kind !== "grammar") return false;
  const grammar = readGrammar(doc.text, doc.split);
  return grammar.rules.length > 0 && isContextFree(grammar);
};

function compare(first: LanguageDoc, second: LanguageDoc): Result {
  if (first.kind === "fa" && second.kind === "fa") return compareFa(first, second);
  const result = compareLanguages(languageOf(first)!, languageOf(second)!);
  if (result.same) return result;
  const spaced =
    first.kind === "grammar" && readGrammar(first.text, first.split).spaced;
  return { ...result, word: result.word.join(spaced ? " " : "") };
}

/** The button that opens the comparison. */
export function Compare({
  doc,
  onAdd,
}: {
  doc: LanguageDoc;
  onAdd: (word: string) => void;
}) {
  const [comparing, setComparing] = useState(false);
  return (
    <>
      <button type="button" className="button" onClick={() => setComparing(true)}>
        <Scale aria-hidden />
        {t("Compare with…")}
      </button>
      {comparing && (
        <CompareDialog doc={doc} onAdd={onAdd} onClose={() => setComparing(false)} />
      )}
    </>
  );
}

/** Whether a document has the same words as another one, or as an expression. */
function CompareDialog({
  doc,
  onAdd,
  onClose,
}: {
  doc: LanguageDoc;
  /** Keeps the word they disagree on with the document's words. */
  onAdd: (word: string) => void;
  onClose: () => void;
}) {
  const { useShelf } = useStore();
  const others = useShelf().docs.filter(
    (other): other is LanguageDoc => other.id !== doc.id && hasLanguage(other),
  );
  const [other, setOther] = useState(others[0]?.id ?? EXPRESSION);
  const [text, setText] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const check = () => {
    setResult(null);
    try {
      const second =
        others.find(({ id }) => id === other) ?? toNfa(readExpression(text)).nfa;
      setProblem(null);
      setResult(compare(doc, second));
    } catch (error) {
      setProblem(
        error instanceof TooLarge
          ? t("These are too large to compare.")
          : expressionProblem(error, text),
      );
    }
  };
  const second = others.find(({ id }) => id === other)?.name;
  return (
    <Dialog title={t("Compare with")} onClose={onClose} className="is-wide">
      <form
        className="mt-3 grid gap-3 text-[13px]"
        onSubmit={(event) => {
          event.preventDefault();
          check();
        }}
      >
        <p className="leading-normal text-muted-foreground">
          {t(
            "Check whether another automaton, a grammar or a regular expression has the same words. If not, you get a word they disagree on.",
          )}
        </p>
        <Select
          aria-label={t("Compare with")}
          className="w-full"
          value={other}
          options={[
            ...others.map(({ id, name }) => ({ value: id, label: name })),
            { value: EXPRESSION, label: t("A regular expression") },
          ]}
          onChange={(value) => {
            setOther(value);
            setResult(null);
            setProblem(null);
          }}
        />
        {other === EXPRESSION && (
          <input
            className="field math"
            aria-label={t("Regular expression")}
            placeholder="(0|1)*01"
            value={text}
            maxLength={500}
            spellCheck={false}
            autoCapitalize="none"
            onChange={(event) => {
              setText(event.target.value);
              setResult(null);
              setProblem(null);
            }}
          />
        )}
        {problem && (
          <p role="alert" className="text-destructive">
            {problem}
          </p>
        )}
        {result && (
          <div role="status" className="outcome" data-good={result.same || undefined}>
            {result.same ? (
              result.upTo !== undefined ? (
                tn(
                  result.upTo,
                  "They agree on every word of up to {count} symbol. Longer words weren’t tried.",
                  "They agree on every word of up to {count} symbols. Longer words weren’t tried.",
                )
              ) : (
                t("They accept the same words.")
              )
            ) : (
              <>
                <p>
                  {rich(
                    result.by === "first"
                      ? msg(
                          "They disagree on <0>{word}</0>. {first} accepts it, {second} doesn’t.",
                        )
                      : msg(
                          "They disagree on <0>{word}</0>. {second} accepts it, {first} doesn’t.",
                        ),
                    [(c) => <b className={result.word ? "math" : undefined}>{c}</b>],
                    {
                      word: named(result.word),
                      first: `“${doc.name}”`,
                      second: second
                        ? `“${second}”`
                        : result.by === "first"
                          ? t("the expression")
                          : t("The expression"),
                    },
                  )}
                </p>
                {!doc.words.includes(result.word) && (
                  <button
                    type="button"
                    className={`${BUTTON} mt-2`}
                    onClick={() => onAdd(result.word)}
                  >
                    {t("Add it to the words")}
                  </button>
                )}
              </>
            )}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className={BUTTON} onClick={onClose}>
            {t("Close")}
          </button>
          <button
            type="submit"
            className={PRIMARY_BUTTON}
            disabled={other === EXPRESSION && !text.trim()}
          >
            {t("Compare")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
