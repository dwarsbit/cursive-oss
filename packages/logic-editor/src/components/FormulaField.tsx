import { asTyped, tidy } from "@scholarkit/logic";
import { useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { enterField } from "../lib/fields";
import { useDress } from "../lib/look";

/**
 * A text field for a formula, in math type. What is typed as `->` or `&` turns into its sign, and
 * the spaces come right when the reader leaves the field.
 */
export function FormulaField({
  value,
  onChange,
  onKeyDown,
  onFocus,
  label,
  placeholder,
  invalid,
  describedBy,
  className = "",
}: {
  value: string;
  onChange: (text: string) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  onFocus?: () => void;
  label: string;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string;
  className?: string;
}) {
  const dress = useDress();
  const own = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  useLayoutEffect(() => {
    // Typing `->` leaves one sign, so the caret has to come along.
    if (caret.current !== null)
      own.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  });

  const write = (before: string, after: string) => {
    const start = asTyped(before);
    // The sign may only be whole with what comes after it.
    const whole = asTyped(before + after);
    caret.current = Math.min(start.length, whole.length);
    onChange(whole);
  };
  const insert = (sign: string) => {
    const { current: field } = own;
    if (!field) return;
    const [from, to] = [field.selectionStart ?? 0, field.selectionEnd ?? 0];
    field.focus();
    write(value.slice(0, from) + sign, value.slice(to));
  };

  const shown = dress(value);
  return (
    <span
      className={`formula-field ${className}`}
      data-value={shown || placeholder || " "}
    >
      <input
        ref={own}
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        value={shown}
        placeholder={placeholder}
        size={1}
        maxLength={400}
        spellCheck={false}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        onFocus={(event) => {
          enterField({ element: event.currentTarget, insert });
          onFocus?.();
        }}
        onChange={(event) => {
          const { value: text, selectionStart } = event.target;
          const at = selectionStart ?? text.length;
          write(text.slice(0, at), text.slice(at));
        }}
        onBlur={() => {
          const neat = tidy(value);
          if (neat !== value) onChange(neat);
        }}
        onKeyDown={onKeyDown}
      />
    </span>
  );
}
