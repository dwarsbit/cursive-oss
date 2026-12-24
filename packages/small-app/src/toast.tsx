import { useEffect, useRef, useSyncExternalStore } from "react";

export interface Toast {
  text: string;
  action?: { label: string; run: () => void };
}

let current: Toast | null = null;
let timer: number | undefined;
const listeners = new Set<() => void>();

/** A line at the bottom of the window that goes away by itself. */
export function toast(next: Toast | null) {
  current = next;
  window.clearTimeout(timer);
  if (next) timer = window.setTimeout(() => toast(null), next.action ? 8_000 : 4_000);
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Where the toasts show; once in an app. */
export function Toaster() {
  const shown = useSyncExternalStore(subscribe, () => current);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // As a popover it is over an open dialog too; hiding first puts it over a newer one.
    ref.current?.hidePopover();
    if (shown) ref.current?.showPopover();
  }, [shown]);
  return (
    <div className="toaster" role="status" ref={ref} popover="manual">
      {shown && (
        <div>
          {shown.text}
          {shown.action && (
            <button
              type="button"
              onClick={() => {
                shown.action?.run();
                toast(null);
              }}
            >
              {shown.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
