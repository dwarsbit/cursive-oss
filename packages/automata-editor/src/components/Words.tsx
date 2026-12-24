import { t } from "@scholarkit/i18n";
import { EPSILON, type Verdict } from "@scholarkit/automata";
import {
  Check,
  Hourglass,
  Infinity as Endless,
  PanelRight,
  Plus,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { verdictLabel } from "../lib/run";
import { IconButton } from "@scholarkit/small-app";

export interface WordsProps {
  words: readonly string[];
  verdicts: readonly Verdict[];
  picked: number | null;
  /** Without it there is nothing to step through yet. */
  onPick?: (index: number) => void;
  onChange: (words: string[]) => void;
  example: string;
  /** Sets a word in math type. */
  show: (word: string) => ReactNode;
}

/** Words to test in a row, each with what comes out, and one picked to step through. */
export function Words({
  words,
  verdicts,
  picked,
  onPick,
  onChange,
  example,
  show,
  adding,
  onAdding,
}: WordsProps & {
  /** The field for a new word is open. */
  adding: boolean;
  onAdding: (adding: boolean) => void;
}) {
  return (
    <section className="words" aria-label={t("Words")}>
      <h2>{t("Words")}</h2>
      <ul>
        {words.map((word, i) => (
          <li key={i} data-picked={i === picked || undefined}>
            <button
              type="button"
              aria-pressed={i === picked}
              title={
                verdicts[i]
                  ? `${verdictLabel(verdicts[i])}. ${t("Step through this word")}`
                  : undefined
              }
              disabled={!onPick}
              onClick={() => onPick?.(i)}
            >
              <span>{show(word || EPSILON)}</span>
              {verdicts[i] && <Verdicted verdict={verdicts[i]} short />}
            </button>
            <Remove {...{ words, onChange }} index={i} />
          </li>
        ))}
        <li className="words-add">
          {adding ? (
            <WordField
              example={example}
              onAdd={adder(words, onChange)}
              onClose={() => onAdding(false)}
            />
          ) : (
            <button type="button" onClick={() => onAdding(true)}>
              <Plus aria-hidden />
              {t("Word")}
            </button>
          )}
        </li>
      </ul>
    </section>
  );
}

/** The same words in a list, over a drawing that fills the window. */
export function WordsCard({
  words,
  verdicts,
  picked,
  onPick,
  onChange,
  example,
  show,
}: WordsProps) {
  const [open, setOpen] = useState(() => window.innerWidth > 900);
  if (!open)
    return (
      <button
        type="button"
        className="button words-card is-closed"
        aria-expanded={false}
        onClick={() => setOpen(true)}
      >
        <PanelRight aria-hidden />
        {t("Words")}
      </button>
    );
  return (
    <section className="words-card" aria-label={t("Words")}>
      <header>
        <h2>{t("Words")}</h2>
        <IconButton label={t("Hide the words")} onClick={() => setOpen(false)}>
          <PanelRight aria-hidden />
        </IconButton>
      </header>
      {words.length > 0 && (
        <ul>
          {words.map((word, i) => (
            <li key={i} data-picked={i === picked || undefined}>
              <button
                type="button"
                aria-pressed={i === picked}
                title={t("Step through this word")}
                disabled={!onPick}
                onClick={() => onPick?.(i)}
              >
                <span>
                  {show(word || EPSILON)}
                  {!word && <small>{t("the empty word")}</small>}
                </span>
                {verdicts[i] && <Verdicted verdict={verdicts[i]} />}
              </button>
              <Remove {...{ words, onChange }} index={i} />
            </li>
          ))}
        </ul>
      )}
      <WordField example={example} onAdd={adder(words, onChange)} />
    </section>
  );
}

const adder =
  (words: readonly string[], onChange: (words: string[]) => void) =>
  (added: string[]) => {
    const fresh = added.filter((word) => !words.includes(word));
    if (fresh.length) onChange([...words, ...new Set(fresh)]);
  };

function Remove({
  words,
  index,
  onChange,
}: Pick<WordsProps, "words" | "onChange"> & { index: number }) {
  return (
    <button
      type="button"
      className="remove"
      aria-label={t("Remove {word}", { word: words[index] || EPSILON })}
      title={t("Remove")}
      onClick={() => onChange(words.filter((_, i) => i !== index))}
    >
      <X aria-hidden />
    </button>
  );
}

const ICONS = { accepted: Check, rejected: X, loops: Endless, unknown: Hourglass };

function Verdicted({ verdict, short }: { verdict: Verdict; short?: boolean }) {
  const Icon = ICONS[verdict];
  return (
    <span className="verdict" data-verdict={verdict}>
      <Icon aria-hidden />
      <span className={short ? "sr-only" : undefined}>{verdictLabel(verdict)}</span>
    </span>
  );
}

/** Words to add: one with Enter, or a pasted list with one on each line. */
function WordField({
  example,
  onAdd,
  onClose,
}: {
  example: string;
  onAdd: (words: string[]) => void;
  /** For a field that opens and closes. */
  onClose?: () => void;
}) {
  const [text, setText] = useState("");
  const read = (lines: string) =>
    lines
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => (line === EPSILON || line === "λ" ? "" : line));
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onAdd(text.trim() ? read(text) : [""]);
        setText("");
      }}
      onBlur={(event) => {
        if (!onClose || event.currentTarget.contains(event.relatedTarget)) return;
        if (text.trim()) onAdd(read(text));
        onClose();
      }}
    >
      <input
        autoFocus={onClose !== undefined}
        className="field math"
        aria-label={t("Word to add")}
        title={t(
          "Leave it empty to add the empty word. You can paste a list of words.",
        )}
        placeholder={t("Such as {example}", { example })}
        value={text}
        maxLength={1000}
        spellCheck={false}
        autoCapitalize="none"
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose?.();
        }}
        onPaste={(event) => {
          const pasted = event.clipboardData.getData("text");
          if (!/\n/.test(pasted.trim())) return;
          event.preventDefault();
          onAdd(read(pasted));
        }}
      />
      <button type="submit" className="button">
        {t("Add")}
      </button>
    </form>
  );
}
