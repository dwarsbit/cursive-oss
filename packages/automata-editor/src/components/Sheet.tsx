import { t } from "@scholarkit/i18n";
import type { Doc } from "@scholarkit/automata";
import type { ReactNode } from "react";
import { useStore } from "../lib/store";
import { kindLabel } from "../lib/words";

/** A document as a page: what it is, its name, and what there is to know about it. */
export function Sheet({
  doc,
  facts,
  aside,
  wide,
  fills,
  children,
}: {
  doc: Doc;
  /** Under the name: `Fact`s. */
  facts?: ReactNode;
  /** Across from the name. */
  aside?: ReactNode;
  /** For two drawings side by side. */
  wide?: boolean;
  /** The page steps aside, for a drawing that fills the window. */
  fills?: boolean;
  children: ReactNode;
}) {
  const { change, saved } = useStore();
  return (
    <main className="desk" data-fills={fills || undefined}>
      <article className={wide ? "sheet is-wide" : "sheet"}>
        <header className="sheet-head">
          <div className="min-w-0 flex-1">
            <p className="sheet-kind">
              {kindLabel(doc)}
              {saved?.(doc)}
            </p>
            <h1>
              <input
                className="sheet-title"
                aria-label={t("Name")}
                placeholder={t("Untitled")}
                value={doc.name}
                maxLength={120}
                onChange={(event) =>
                  change({ ...doc, name: event.target.value }, "name")
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === "Escape")
                    event.currentTarget.blur();
                }}
              />
            </h1>
          </div>
          {aside && <div className="sheet-aside">{aside}</div>}
        </header>
        {facts && <dl className="facts">{facts}</dl>}
        {children}
      </article>
    </main>
  );
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** A part of the page under a small heading. */
export function Part({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="part">
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}
