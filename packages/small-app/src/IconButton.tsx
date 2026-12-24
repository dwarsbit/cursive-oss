import type { MouseEvent, ReactNode } from "react";

export function IconButton({
  label,
  shortcut,
  onClick,
  pressed,
  disabled,
  children,
}: {
  label: string;
  shortcut?: string;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
  /** For a button that stays on. */
  pressed?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="icon-button"
      aria-label={label}
      aria-pressed={pressed}
      title={shortcut ? `${label} (${shortcut})` : label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
