/**
 * The reference check while someone writes: which of the project's works
 * were retracted, marked where the page cites them, in its reference list
 * and in the menu that cites a work.
 */

import { fileNotification } from "@scholarkit/account-menu";
import {
  formatNoticeDay,
  NoticeLink,
  NoticePill,
  noticesToFile,
  useNotices,
  type CitationMark,
  type Cited,
  type CheckedWork,
  type Notices,
} from "@scholarkit/assistant";
import { setCitationMarks } from "@scholarkit/editor/editor/citation-marks";
import { isPagePath } from "@scholarkit/editor/lib/paths";
import type { Page } from "@scholarkit/editor/lib/page-file";
import { useBinderSource } from "@scholarkit/editor/references/binders";
import type { PaperMarks } from "@scholarkit/editor/references/paper-marks";
import { pageReferences } from "@scholarkit/editor/references/reference";
import type { Editor as TiptapEditor } from "@tiptap/react";
import { useEffect, useMemo } from "react";
import { citedOnPage } from "@/lib/citation-check";
import { projectWorks, referencesOf, type ProjectWork } from "@/lib/reference-check";

/** The citations of a work among these: a work can have another key on each page. */
export function citationsOf(cited: Cited[], work: CheckedWork): Cited[] {
  const { copies } = work as ProjectWork;
  return cited.filter((entry) =>
    copies.some(({ path, key }) => entry.file === path && entry.key === key),
  );
}

export interface ReferenceMarks {
  /** Every work of the project. */
  works: ProjectWork[];
  notices: Notices;
  /** Where the open page cites a work with a notice. */
  marks: CitationMark[];
  papers: PaperMarks;
}

export function useReferenceMarks(
  project: string,
  pages: Record<string, string> | undefined,
  active: string | null,
  /** The open page as it is now, also before it is saved. */
  page: Page | null,
): ReferenceMarks {
  const source = useBinderSource();
  const markdown = page?.markdown;
  const own = useMemo(
    () => (markdown === undefined ? null : pageReferences(markdown)),
    [markdown],
  );
  const works = useMemo(
    () =>
      projectWorks(
        Object.keys(pages ?? {})
          .filter(isPagePath)
          .sort()
          .map((path) => ({
            path,
            refs: path === active && own ? own : referencesOf(path, pages![path]!),
          })),
      ),
    [pages, active, own],
  );
  const notices = useNotices(project, works, source?.paperNotices, (fresh) =>
    // Also into the account's notifications, for a project that is in the account.
    noticesToFile(fresh, works).forEach(fileNotification),
  );

  const marks = useMemo<CitationMark[]>(() => {
    const marked = works.flatMap((work) => {
      const notice = work.copies.some(({ path }) => path === active)
        ? notices.marked(work)
        : null;
      return notice ? [{ work, notice }] : [];
    });
    if (!marked.length || !active || markdown === undefined) return [];
    const cited = citedOnPage(active, markdown);
    return marked.flatMap(({ work, notice }) =>
      citationsOf(cited, work).map((entry) => ({
        cited: entry,
        tone: notice.kind === "retracted" ? ("bad" as const) : ("warn" as const),
        selected: false,
        alone: true,
      })),
    );
  }, [works, notices, active, markdown]);

  const { marked, look } = notices;
  const papers = useMemo<PaperMarks>(
    () => ({
      pill: (ids) => {
        const notice = marked(ids);
        return notice && <NoticePill notice={notice} />;
      },
      line: (ids) => {
        const notice = marked(ids);
        return (
          notice && (
            <div className="bib-note bib-notice">
              <NoticePill notice={notice} />
              {notice.date && <span>{formatNoticeDay(notice.date)}</span>}
              {notice.notice && <NoticeLink notice={notice} />}
            </div>
          )
        );
      },
      look,
    }),
    [marked, look],
  );
  return { works, notices, marks, papers };
}

/**
 * Draws the marks of the open page in its blocks. A page that just opened gets its blocks a
 * moment later, so they are drawn again then.
 */
export function useDrawnMarks(
  editor: React.RefObject<TiptapEditor | null>,
  active: string | null,
  /** Whether the page shows as blocks. */
  visual: boolean,
  marks: CitationMark[],
) {
  useEffect(() => {
    if (!visual) return;
    const draw = () => {
      if (!editor.current) return;
      setCitationMarks(
        editor.current,
        marks
          .filter((mark) => mark.cited.file === active)
          .map(({ cited, tone, selected, alone }) => ({
            raw: cited.found.raw,
            nth: cited.found.nth,
            tone,
            selected,
            alone,
          })),
      );
    };
    draw();
    const timer = window.setTimeout(draw, 120);
    return () => window.clearTimeout(timer);
  }, [marks, active, visual, editor]);
}
