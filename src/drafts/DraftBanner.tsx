import { useEffect, useState } from "react";
import { FileText, Sparkles, TriangleAlert, Undo2 } from "lucide-react";
import { cn } from "@scholarkit/editor/lib/cn";
import { t } from "@scholarkit/i18n";

const SMALL_BUTTON =
  "inline-flex h-7 flex-none items-center gap-1.5 rounded-md border bg-background px-2.5 text-xs font-medium hover:bg-muted";

/**
 * Over a draft until the author keeps it: where it came from, a reminder
 * to check its numbers, the numbers the paper doesn't have, and Undo
 * draft and Keep.
 */
export function DraftBanner({
  kind,
  count,
  paper,
  missing,
  onOpenPaper,
  onUndo,
  onKeep,
}: {
  kind: "talk" | "poster";
  /** The talk's slides. */
  count: number;
  /** The paper's title; null when it is gone. */
  paper: string | null;
  /** Numbers in the draft that the paper doesn't have. */
  missing: string[];
  onOpenPaper: (() => void) | null;
  onUndo: () => void;
  onKeep: () => void;
}) {
  const name = paper ?? t("the paper");
  return (
    <div className="draft-banner" role="status">
      <Sparkles className="mt-0.5 size-4 flex-none text-tint-foreground" aria-hidden />
      <div className="min-w-0 flex-1">
        <p>
          <b>
            {kind === "talk"
              ? t("Drafted {count} slides from {paper}.", { count, paper: name })
              : t("Drafted a poster from {paper}.", { paper: name })}
          </b>{" "}
          {kind === "talk"
            ? t("Check each number against the paper before you present.")
            : t("Check each number against the paper before you print.")}
        </p>
        {missing.length > 0 && (
          <p className="mt-1 flex items-start gap-1.5">
            <TriangleAlert
              className="mt-px size-3.5 flex-none text-warning"
              aria-hidden
            />
            <span>
              {t("The paper doesn’t have these numbers: {numbers}.", {
                numbers: missing.slice(0, 8).join(", "),
              })}
            </span>
          </p>
        )}
      </div>
      {onOpenPaper && (
        <button type="button" className={SMALL_BUTTON} onClick={onOpenPaper}>
          <FileText className="size-3.5" aria-hidden />
          {t("Open paper")}
        </button>
      )}
      <button type="button" className={SMALL_BUTTON} onClick={onUndo}>
        <Undo2 className="size-3.5" aria-hidden />
        {t("Undo draft")}
      </button>
      <button
        type="button"
        className={cn(
          SMALL_BUTTON,
          "border-primary-edge bg-primary-fill text-primary-foreground hover:bg-primary-fill/85",
        )}
        onClick={onKeep}
      >
        {t("Keep")}
      </button>
    </div>
  );
}

/** "From the paper · 4.1 Agreement": where a drafted slide or poster section came from. */
export function FromMark({ paper, section }: { paper: string; section: string }) {
  return (
    <span
      className="draft-from"
      title={t("From {paper}, {section}", { paper, section })}
    >
      <FileText className="size-3 flex-none" aria-hidden />
      <span className="truncate">{t("From the paper · {section}", { section })}</span>
    </span>
  );
}

/**
 * The source marks on a drafted poster, each over the right end of its
 * section's heading. They sit over the sheet, and print with nothing.
 */
export function PosterMarks({
  sheet,
  sources,
  paper,
  stamp,
}: {
  sheet: React.RefObject<HTMLElement | null>;
  sources: Map<string, string>;
  paper: string;
  /** Changes when the columns may have moved. */
  stamp: unknown;
}) {
  const [marks, setMarks] = useState<
    Array<{ key: string; section: string; top: number; right: number }>
  >([]);
  useEffect(() => {
    const element = sheet.current;
    if (!element) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = element.getBoundingClientRect();
        const scale = box.width / (element.offsetWidth || 1);
        const found: typeof marks = [];
        element
          .querySelectorAll<HTMLElement>(".poster-column h2")
          .forEach((heading, i) => {
            const section = sources.get(heading.textContent?.trim() ?? "");
            if (!section) return;
            const place = heading.getBoundingClientRect();
            found.push({
              key: `${i}:${section}`,
              section,
              top: (place.top - box.top) / scale,
              right: (box.right - place.right) / scale,
            });
          });
        setMarks(found);
      });
    };
    measure();
    const observer = new MutationObserver(measure);
    observer.observe(element, { subtree: true, childList: true, characterData: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [sheet, sources, stamp]);
  return (
    <>
      {marks.map((mark) => (
        <span
          key={mark.key}
          className="poster-from"
          style={{ top: mark.top, right: mark.right }}
          aria-hidden
        >
          <FromMark paper={paper} section={mark.section} />
        </span>
      ))}
    </>
  );
}
