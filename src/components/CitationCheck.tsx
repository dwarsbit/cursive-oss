import {
  citationsInMarkdown,
  citedIn,
  CitationPanel,
  type CheckRequest,
  type CheckResponse,
  type Cited,
  type CitationMark,
  type CitationModel,
  type CitedWork,
  type UsageSource,
} from "@scholarkit/assistant";
import {
  replaceBeforeCitation,
  setCitationMarks,
  showCitation,
} from "@scholarkit/editor/editor/citation-marks";
import { isPagePath } from "@scholarkit/editor/lib/paths";
import { readPage, type Page } from "@scholarkit/editor/lib/page-file";
import { useBinderSource } from "@scholarkit/editor/references/binders";
import { passagesOf } from "@scholarkit/editor/references/passages";
import {
  familyName,
  pageReferences,
  type Reference,
} from "@scholarkit/editor/references/reference";
import { t } from "@scholarkit/i18n";
import type { Editor as TiptapEditor } from "@tiptap/react";
import { useCallback, useEffect, useMemo, useState } from "react";

/** A reference as the check finds its work: by its Binder item, and by its details. */
function workOf(ref: Reference): CitedWork {
  const first = ref.author[0] ?? ref.editor[0] ?? "";
  const work = {
    ...(ref.doi ? { doi: ref.doi } : {}),
    ...(ref.title ? { title: ref.title } : {}),
    ...(ref.year ? { year: ref.year } : {}),
    ...(first ? { author: familyName(first) } : {}),
  };
  return {
    author: ref.author.length ? ref.author : ref.editor,
    year: ref.year,
    source: ref.binder
      ? { binder: ref.binder.id, item: ref.binder.item, path: ref.binder.path, work }
      : { work },
    passages: passagesOf(ref) !== null,
  };
}

/** The citations of one page, each with the reference the page keeps for it. */
export function citedOnPage(path: string, markdown: string): Cited[] {
  const found = citationsInMarkdown(markdown);
  if (!found.length) return [];
  const refs = new Map(pageReferences(markdown).map((ref) => [ref.key, ref]));
  return citedIn(path, found, (key) => {
    const ref = refs.get(key);
    return ref ? workOf(ref) : null;
  });
}

/**
 * The citation check, docked where the assistant docks: it reads the open
 * page or every page of the project, and marks what needs a look in the page.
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
  onClose: () => void;
}) {
  const binders = useBinderSource();
  const [scope, setScope] = useState<"page" | "project">("page");
  const [selected, setSelected] = useState<string | null>(null);
  const [marks, setMarks] = useState<CitationMark[]>([]);
  /** A citation to show once its page is open. */
  const [pending, setPending] = useState<Cited | null>(null);

  const openMarkdown = page?.markdown;
  const cited = useMemo(() => {
    const read = (path: string) =>
      path === active && openMarkdown !== undefined
        ? openMarkdown
        : readPage(pages[path] ?? "").markdown;
    const paths =
      scope === "project"
        ? Object.keys(pages).filter(isPagePath).sort()
        : active
          ? [active]
          : [];
    return paths.flatMap((path) => citedOnPage(path, read(path)));
  }, [scope, pages, active, openMarkdown]);

  // The marks of the open page, drawn in its blocks. A page that just opened gets its blocks a
  // moment later, so they are drawn again then.
  useEffect(() => {
    if (!visual) return;
    const draw = () => {
      const current = editor.current;
      if (!current) return;
      setCitationMarks(
        current,
        marks
          .filter((mark) => mark.cited.file === active)
          .map((mark) => ({
            raw: mark.cited.found.raw,
            nth: mark.cited.found.nth,
            tone: mark.tone,
            selected: mark.selected,
          })),
      );
    };
    draw();
    const timer = window.setTimeout(draw, 120);
    return () => window.clearTimeout(timer);
  }, [marks, active, visual, editor]);
  // Closing the panel takes the marks away.
  useEffect(
    () => () => {
      if (editor.current) setCitationMarks(editor.current, []);
    },
    [editor],
  );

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

  return (
    <aside className="assistant-dock">
      <CitationPanel
        key={projectKey}
        project={projectKey}
        cited={cited}
        where={scope === "project" ? t("in this project") : t("on this page")}
        draft="page"
        scope={{
          options: [
            { id: "page", label: t("This page") },
            { id: "project", label: t("Whole project") },
          ],
          value: scope,
          onChange: (id) => {
            setSelected(null);
            setScope(id === "project" ? "project" : "page");
          },
        }}
        check={check}
        model={model}
        meaning={model.state === "ready" && model.ours}
        usage={usage}
        onUsed={onUsed}
        selected={selected}
        onSelect={select}
        onMarks={setMarks}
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
