import { t } from "@scholarkit/i18n";
import type { Doc } from "@scholarkit/logic";
import { Check, X } from "lucide-react";
import type { ReactNode } from "react";
import { useStore } from "../lib/store";

/** The page a document is on: its name, then the work, with a bar of buttons under it. */
export function Sheet({
  doc,
  kind,
  badge,
  dock,
  children,
}: {
  doc: Doc;
  /** Above the name: what this is. */
  kind: ReactNode;
  badge: ReactNode;
  dock: ReactNode;
  children: ReactNode;
}) {
  const { change, saved } = useStore();
  return (
    <main className="desk">
      <div className="desk-scroll">
        <article className="sheet">
          <header>
            <div className="sheet-title">
              <div className="sheet-kind">
                {kind}
                {saved?.(doc)}
              </div>
              <input
                aria-label={t("Name")}
                value={doc.name}
                placeholder={t("Untitled")}
                maxLength={120}
                onChange={(event) =>
                  change({ ...doc, name: event.target.value }, "name")
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === "Escape")
                    event.currentTarget.blur();
                }}
              />
            </div>
            {badge}
          </header>
          {children}
        </article>
      </div>
      <div className="dock" role="toolbar" aria-label={t("Tools")}>
        {dock}
      </div>
    </main>
  );
}

export function Badge({
  is,
  children,
}: {
  is: "good" | "bad" | "open";
  children: ReactNode;
}) {
  return (
    <span className="badge" data-is={is} role="status">
      {is === "good" ? <Check aria-hidden /> : is === "bad" ? <X aria-hidden /> : null}
      {children}
    </span>
  );
}

/** A few sentences about the work, right where they belong. */
export function Note({
  is = "plain",
  title,
  actions,
  children,
}: {
  is?: "good" | "bad" | "hint" | "plain";
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="note" data-is={is}>
      <p>
        {title && <b>{title}</b>} {children}
      </p>
      {actions && <div className="note-actions">{actions}</div>}
    </div>
  );
}
