import { t } from "@scholarkit/i18n";
import { setPremises, type Doc } from "@scholarkit/logic";
import { Plus } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { useStore } from "../lib/store";
import { formulaProblem } from "../lib/words";
import { FormulaField } from "./FormulaField";

const withPremises = (doc: Doc, premises: string[]): Doc =>
  doc.kind === "proof" ? setPremises(doc, premises) : { ...doc, premises };

/** The formulas a document is about, written as one line: P → Q, P ∴ Q. */
export function Argument({
  doc,
  root,
}: {
  doc: Doc;
  /** Holds the fields, so that another part can move the caret to a premise. */
  root: RefObject<HTMLDivElement | null>;
}) {
  const { change, replace } = useStore();
  const id = useId();
  const mode = doc.kind === "table" ? doc.mode : "argument";
  const [typing, setTyping] = useState<string | null>(null);
  const next = useRef<number | null>(null);
  const caret = useRef<number | null>(null);
  useEffect(() => {
    if (next.current === null) return;
    const field = focusPremise(root.current, next.current);
    if (caret.current !== null) field?.setSelectionRange(caret.current, caret.current);
    next.current = caret.current = null;
  });
  // Something new starts with writing it.
  const isNew = !doc.conclusion && doc.premises.every((text) => !text);
  useEffect(() => {
    if (isNew) root.current?.querySelector("input")?.focus();
    // Only when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const premises = mode === "compare" ? doc.premises.slice(0, 1) : doc.premises;

  // An empty premise next to others goes away when the caret leaves it.
  const left =
    mode === "argument" &&
    premises.length > 1 &&
    premises.some((text, i) => !text.trim() && typing !== `${i}`);
  useEffect(() => {
    if (!left) return;
    const tidyUp = () => {
      // Not while the mouse is down: what it is pressing would move away from under it.
      if (document.querySelector(":active")) {
        timer = window.setTimeout(tidyUp, 40);
        return;
      }
      // The caret is still here when the reader only went to another window.
      const field = root.current?.querySelector<HTMLInputElement>("input:focus");
      const at = Number(field?.closest<HTMLElement>("[data-field]")?.dataset.field);
      const stays = (text: string, i: number) => !!text.trim() || i === at;
      const kept = doc.premises.filter(stays);
      if (kept.length === doc.premises.length) return;
      if (field && at >= 0) {
        next.current = doc.premises.slice(0, at).filter(stays).length;
        caret.current = field.selectionStart;
      }
      replace(withPremises(doc, kept.length ? kept : [""]));
    };
    let timer = window.setTimeout(tidyUp);
    return () => window.clearTimeout(timer);
  }, [left, doc, root]);

  const setPremise = (at: number, text: string) =>
    change(
      withPremises(
        doc,
        doc.premises.map((own, i) => (i === at ? text : own)),
      ),
      `premise:${at}`,
    );
  const insert = (at: number) => {
    const empty = doc.premises.findIndex((text) => !text.trim());
    if (empty >= 0) {
      focusPremise(root.current, empty);
      return;
    }
    // Nothing to undo until something is in it.
    replace(withPremises(doc, doc.premises.toSpliced(at, 0, "")));
    next.current = at;
  };
  const remove = (at: number) => {
    change(withPremises(doc, doc.premises.toSpliced(at, 1)));
    next.current = Math.max(0, at - 1);
  };
  const premiseKeys = (at: number) => (event: KeyboardEvent<HTMLInputElement>) => {
    if (mode !== "argument" || event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      insert(at + 1);
    } else if (
      event.key === "Backspace" &&
      !event.currentTarget.value &&
      doc.premises.length > 1
    ) {
      event.preventDefault();
      remove(at);
    }
  };

  // What someone is still typing isn't wrong yet.
  const problems = [
    ...(mode === "formula" ? [] : premises.map((text, i) => ({ key: `${i}`, text }))),
    { key: "last", text: doc.conclusion },
  ].flatMap(({ key, text }) => {
    const problem = text.trim() && key !== typing ? formulaProblem(text) : null;
    return problem ? [{ key, text, problem }] : [];
  });
  const field = (key: string) => ({
    invalid: problems.some((own) => own.key === key),
    describedBy: `${id}${key}`,
  });

  return (
    <div
      className="argument"
      ref={root}
      onFocus={(event) =>
        setTyping(
          (event.target as Element).closest<HTMLElement>("[data-field]")?.dataset
            .field ?? null,
        )
      }
      onBlur={() => setTyping(null)}
    >
      <div className="argument-line">
        {mode !== "formula" &&
          premises.map((text, i) => (
            <span key={i} className="argument-part" data-field={i}>
              <FormulaField
                value={text}
                label={
                  mode === "compare"
                    ? t("First formula")
                    : t("Premise {number}", { number: i + 1 })
                }
                placeholder={mode === "compare" ? t("First formula") : t("Premise")}
                onChange={(own) => setPremise(i, own)}
                onKeyDown={premiseKeys(i)}
                {...field(`${i}`)}
              />
              {i < premises.length - 1 && <span aria-hidden>,</span>}
            </span>
          ))}
        {mode === "argument" && (
          <>
            <button
              type="button"
              className="argument-add"
              title={t("Add a premise")}
              aria-label={t("Add a premise")}
              onClick={() => insert(doc.premises.length)}
            >
              <Plus aria-hidden />
            </button>
            <span className="therefore" role="img" aria-label={t("Therefore")}>
              ∴
            </span>
          </>
        )}
        {mode === "compare" && <span className="argument-and">{t("and")}</span>}
        <span className="argument-part" data-field="last">
          <FormulaField
            value={doc.conclusion}
            label={
              mode === "argument"
                ? t("Conclusion")
                : mode === "compare"
                  ? t("Second formula")
                  : t("Formula")
            }
            placeholder={
              mode === "argument"
                ? t("Conclusion")
                : mode === "compare"
                  ? t("Second formula")
                  : t("Formula")
            }
            onChange={(text) => change({ ...doc, conclusion: text }, "conclusion")}
            {...field("last")}
          />
        </span>
      </div>
      {problems.map(({ key, problem }) => (
        <p key={key} id={`${id}${key}`} className="field-problem">
          {problem}
        </p>
      ))}
    </div>
  );
}

export function focusPremise(root: HTMLElement | null, at: number) {
  const field = root?.querySelector<HTMLInputElement>(`[data-field="${at}"] input`);
  field?.focus();
  return field;
}
