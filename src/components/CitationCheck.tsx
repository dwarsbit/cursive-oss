import type { TaskPlace } from "@scholarkit/account-menu";
import {
  CitationPanel,
  type CheckRequest,
  type CheckResponse,
  type Cited,
  referenceRows,
  useVersions,
  type CheckedWork,
  type CitationMark,
  type Notices,
  type CitationModel,
  type UsageSource,
} from "@scholarkit/assistant";
import {
  replaceBeforeCitation,
  showCitation,
} from "@scholarkit/editor/editor/citation-marks";
import { setTextMarks, showText } from "@scholarkit/editor/editor/text-marks";
import { isPagePath } from "@scholarkit/editor/lib/paths";
import { readPage, type Page } from "@scholarkit/editor/lib/page-file";
import { useBinderSource } from "@scholarkit/editor/references/binders";
import { changeReference } from "@scholarkit/editor/references/reference";
import { isShown } from "@scholarkit/features";
import { t } from "@scholarkit/i18n";
import type { Editor as TiptapEditor } from "@tiptap/react";
import { citationsOf } from "@/components/ReferenceMarks";
import { citedOnPage } from "@/lib/citation-check";
import { testsOnPage } from "@/lib/number-check";
import { withFound, type ProjectWork } from "@/lib/reference-check";
import {
  NumberTab,
  testsIn,
  useNumbers,
  type NumberFound,
  type NumberMark,
} from "@scholarkit/chart-editor/number-check";
import { useCallback, useEffect, useMemo, useState } from "react";

const findTests = (text: string) => testsIn(text, "markdown");

/**
 * The check of citations and references, docked where the assistant docks: it
 * reads the open page or every page of the project, and marks what needs a
 * look in the page.
 */
export function CitationCheckDock({
  projectKey,
  pages,
  active,
  page,
  editor,
  visual,
  model,
  usage,
  onUsed,
  onOpenPage,
  onChangePage,
  works,
  notices,
  background,
  scope,
  onScope,
  onMarks,
  onClose,
}: {
  /** Names the project on this device. */
  projectKey: string;
  pages: Record<string, string>;
  active: string | null;
  /** The open page as it is now, also before it is saved. */
  page: Page | null;
  editor: React.RefObject<TiptapEditor | null>;
  /** Whether the page shows as blocks: the marks are drawn there. */
  visual: boolean;
  model: CitationModel;
  usage: UsageSource | null;
  onUsed: () => void;
  onOpenPage: (path: string) => void;
  /** Changes a page's Markdown. Throws when the page is gone. */
  onChangePage: (path: string, change: (markdown: string) => string) => void;
  /** The works the project refers to, and which were retracted. */
  works: ProjectWork[];
  notices: Notices;
  /** The project, as the list of work in the background names it. */
  background: { place: TaskPlace; name: string };
  /** What is checked: the open page or every page. */
  scope: "page" | "project";
  onScope: (scope: "page" | "project") => void;
  /** What to mark in the open page; the app draws it. */
  onMarks: (marks: CitationMark[]) => void;
  onClose: () => void;
}) {
  const binders = useBinderSource();
  const [selected, setSelected] = useState<string | null>(null);
  /** A citation to show once its page is open. */
  const [pending, setPending] = useState<Cited | null>(null);

  const openMarkdown = page?.markdown;
  const { cited, tested } = useMemo(() => {
    const paths =
      scope === "project"
        ? Object.keys(pages).filter(isPagePath).sort()
        : active
          ? [active]
          : [];
    const texts = paths.map((path) => ({
      path,
      markdown:
        path === active && openMarkdown !== undefined
          ? openMarkdown
          : readPage(pages[path] ?? "").markdown,
    }));
    return {
      cited: texts.flatMap(({ path, markdown }) => citedOnPage(path, markdown)),
      tested: texts.flatMap(({ path, markdown }) => testsOnPage(path, markdown)),
    };
  }, [scope, pages, active, openMarkdown]);
  const numbers = useNumbers(projectKey, tested);

  useEffect(() => {
    if (!pending || pending.file !== active) return;
    // The page's blocks are there a moment after it opens.
    const timer = window.setTimeout(() => {
      const current = editor.current;
      if (current) showCitation(current, pending.found.raw, pending.found.nth);
      setPending(null);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [pending, active, editor]);

  const scoped = useMemo(
    () =>
      scope === "project"
        ? works
        : works.filter((work) => work.copies.some(({ path }) => path === active)),
    [scope, works, active],
  );
  const versions = useVersions(projectKey, scoped, binders?.findReferences);
  const rows = useMemo(
    () => referenceRows(scoped, notices, versions),
    [scoped, notices, versions],
  );
  const citations = useCallback(
    (work: CheckedWork) => citationsOf(cited, work),
    [cited],
  );

  const check = useMemo(
    () =>
      binders
        ? (request: CheckRequest) =>
            binders.checkCitations(request) as Promise<CheckResponse>
        : null,
    [binders],
  );
  const select = useCallback(
    (entry: Cited | null) => {
      setSelected(entry?.id ?? null);
      if (!entry) return;
      if (entry.file !== active) onOpenPage(entry.file);
      setPending(entry);
    },
    [active, onOpenPage],
  );

  /** A result of a test to show once its page is open. */
  const [toShow, setToShow] = useState<NumberFound | null>(null);
  useEffect(() => {
    if (!toShow || toShow.file !== active) return;
    const timer = window.setTimeout(() => {
      if (editor.current) showText(editor.current, findTests, toShow.said, toShow.nth);
      setToShow(null);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [toShow, active, editor]);
  const [numberMarks, setNumberMarks] = useState<NumberMark[]>([]);
  useEffect(() => {
    if (!visual) return;
    const draw = () => {
      if (!editor.current) return;
      setTextMarks(
        editor.current,
        findTests,
        numberMarks
          .filter(({ found }) => found.file === active)
          .map(({ found: { said, nth }, tone, selected }) => ({
            said,
            nth,
            tone,
            selected,
          })),
      );
    };
    draw();
    // A page that just opened gets its blocks a moment later.
    const timer = window.setTimeout(draw, 120);
    return () => window.clearTimeout(timer);
  }, [numberMarks, active, visual, editor]);
  useEffect(
    () => () => {
      if (editor.current) setTextMarks(editor.current, findTests, []);
    },
    [editor],
  );

  const scopes = {
    options: [
      { id: "page", label: t("This page") },
      { id: "project", label: t("Whole project") },
    ],
    value: scope,
    onChange: (id: string) => {
      setSelected(null);
      onScope(id === "project" ? "project" : "page");
    },
  };

  return (
    <aside className="assistant-dock">
      <CitationPanel
        key={projectKey}
        project={projectKey}
        cited={cited}
        where={scope === "project" ? t("in this project") : t("on this page")}
        draft="page"
        background={
          scope === "project"
            ? { app: "cursive", ...background }
            : {
                app: "cursive",
                place: { ...background.place, ...(active && { path: active }) },
                name: page?.title.trim() || t("Untitled"),
              }
        }
        scope={scopes}
        references={{
          rows,
          where: scope === "project" ? t("in this project") : t("on this page"),
          scope: scopes,
          notices,
          versions,
          signedIn: binders !== null,
          citations,
          onUse: async (uses) => {
            for (const { work, proposal } of uses)
              // The same work can be kept on several pages: each copy gets it.
              for (const { path, key } of (work as ProjectWork).copies)
                onChangePage(path, (markdown) =>
                  changeReference(markdown, key, (ref) => withFound(ref, proposal)),
                );
          },
          onShow: (work) => {
            const [first] = citations(work);
            const file = first?.file ?? (work as ProjectWork).copies[0]?.path;
            if (file && file !== active) onOpenPage(file);
            if (first) setPending(first);
          },
        }}
        numbers={
          __CHART_TESTS__ && isShown("chart-tests")
            ? {
                count: numbers.count,
                wrong: numbers.wrong.length,
                tab: (
                  <NumberTab
                    numbers={numbers}
                    where={
                      scope === "project" ? t("in this project") : t("on this page")
                    }
                    scope={scopes}
                    place={() => t("Show on the page")}
                    onShow={(found) => {
                      if (found.file !== active) onOpenPage(found.file);
                      setToShow(found);
                    }}
                    onMarks={setNumberMarks}
                  />
                ),
              }
            : undefined
        }
        check={check}
        model={model}
        meaning={model.state === "ready" && model.ours}
        usage={usage}
        onUsed={onUsed}
        selected={selected}
        onSelect={select}
        onMarks={onMarks}
        onReword={async (rewording) => {
          const current = editor.current;
          if (!visual || !current || rewording.cited.file !== active)
            throw new Error(t("Open the page as blocks to keep a wording."));
          const { raw, nth } = rewording.cited.found;
          if (!replaceBeforeCitation(current, raw, nth, rewording.from, rewording.to))
            throw new Error(
              t(
                "The page doesn't have these words in one piece. Change them yourself.",
              ),
            );
        }}
        onOpenSource={(source, passage) => {
          if (!binders || !source.binder || !source.item) return;
          binders.open(
            {
              id: source.binder,
              name: source.binderName ?? "",
              item: source.item,
              path: source.path ?? "",
              version: "",
            },
            passage
              ? {
                  page: passage.page,
                  unit: source.unit ?? null,
                  text: passage.text,
                  from: "cursive",
                }
              : undefined,
          );
        }}
        onClose={onClose}
      />
    </aside>
  );
}
