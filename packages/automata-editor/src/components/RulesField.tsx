import { t } from "@scholarkit/i18n";
import type { Doc } from "@scholarkit/automata";
import { useImperativeHandle, useRef, type ReactNode, type Ref } from "react";
import { historyKey } from "@scholarkit/small-app";
import { useStore } from "../lib/store";

export interface RulesHandle {
  /** Puts text where the caret is, such as an arrow. */
  insert: (text: string) => void;
  /** Starts a new line at the end. */
  addRule: () => void;
}

/** A column of facts beside the rules, one for each line. */
export interface Column {
  title: string;
  cells: ReactNode[];
}

/**
 * Rules as text, one on a line, with what the app calls each of them in front. They are set in
 * math type until someone goes into the field to change them.
 */
export function RulesField({
  ref,
  doc,
  text,
  onChange,
  numbers,
  hot = null,
  bad,
  placeholder,
  show,
  columns = [],
}: {
  ref?: Ref<RulesHandle>;
  doc: Doc;
  text: string;
  /** Changes with the same key are one step to undo. */
  onChange: (text: string, key: string) => void;
  numbers: readonly string[];
  /** The line of the rule at work. */
  hot?: number | null;
  /** Lines that can't be read. */
  bad: ReadonlySet<number>;
  placeholder: string;
  /** Sets a line in math type. */
  show: (line: string) => ReactNode;
  columns?: readonly Column[];
}) {
  const { undo, redo } = useStore();
  const field = useRef<HTMLTextAreaElement>(null);
  const lines = text.split("\n");
  const write = (own: HTMLTextAreaElement) => {
    // An arrow is easier to type than to find; the caret stays where it is.
    for (let at; (at = own.value.indexOf("->")) >= 0;) {
      const caret = own.selectionStart;
      own.setRangeText("→", at, at + 2);
      const place = caret >= at + 2 ? caret - 1 : caret;
      own.setSelectionRange(place, place);
    }
    const line = own.value.slice(0, own.selectionStart).split("\n").length;
    onChange(own.value, `text ${line}`);
  };
  useImperativeHandle(ref, () => ({
    insert: (added) => {
      const own = field.current!;
      own.focus();
      own.setRangeText(added, own.selectionStart, own.selectionEnd, "end");
      write(own);
    },
    addRule: () => {
      const own = field.current!;
      own.focus();
      own.setSelectionRange(own.value.length, own.value.length);
      if (!own.value.trim() || own.value.endsWith("\n")) return;
      own.setRangeText("\n", own.value.length, own.value.length, "end");
      write(own);
    },
  }));
  return (
    <div className="rules" data-columns={columns.length > 0 || undefined}>
      <div className="rules-gutter" aria-hidden>
        {lines.map((_, line) => (
          <span
            key={line}
            data-hot={line === hot || undefined}
            data-bad={bad.has(line) || undefined}
          >
            {bad.has(line) ? "!" : numbers[line]}
          </span>
        ))}
      </div>
      <div className="rules-text">
        <textarea
          ref={field}
          className="math"
          aria-label={t("Rules")}
          placeholder={placeholder}
          value={text}
          rows={Math.max(1, lines.length)}
          maxLength={20_000}
          wrap="off"
          spellCheck={false}
          autoCapitalize="none"
          autoComplete="off"
          onChange={(event) => write(event.target)}
          onKeyDown={(event) => {
            const what = historyKey(event.nativeEvent, true);
            if (!what) return;
            event.preventDefault();
            event.stopPropagation();
            (what === "undo" ? undo : redo)(doc.id);
          }}
        />
        <div className="rules-set" aria-hidden>
          {lines.map((line, i) => (
            <span key={i} data-hot={i === hot || undefined}>
              {show(line)}
            </span>
          ))}
        </div>
      </div>
      {columns.map(({ title, cells }) => (
        <div key={title} className="rules-column">
          <h3>{title}</h3>
          {lines.map((_, i) => (
            <span key={i} data-hot={i === hot || undefined}>
              {cells[i]}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
