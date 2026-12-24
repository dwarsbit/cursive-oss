const mac = /Mac|iPhone|iPad/.test(navigator.platform);

/** The modifier as the reader's system writes it: ⌘ before the key, or Ctrl+. */
export const MOD = mac ? "⌘" : "Ctrl+";
export const SHIFT_MOD = mac ? "⇧⌘" : "Ctrl+Shift+";

/** Whether a key press means undo or redo; a text field usually has its own. */
export function historyKey(
  event: KeyboardEvent,
  inField = false,
): "undo" | "redo" | null {
  if (!(mac ? event.metaKey : event.ctrlKey)) return null;
  const target = event.target as Element | null;
  if (!inField && target?.closest("input, textarea, [contenteditable=true]"))
    return null;
  const key = event.key.toLowerCase();
  if (key === "z") return event.shiftKey ? "redo" : "undo";
  return key === "y" && !mac ? "redo" : null;
}

/** Whether a key press asks to save, also from a text field. */
export const isSaveKey = (event: KeyboardEvent): boolean =>
  (mac ? event.metaKey : event.ctrlKey) &&
  !event.shiftKey &&
  !event.altKey &&
  event.key.toLowerCase() === "s";
