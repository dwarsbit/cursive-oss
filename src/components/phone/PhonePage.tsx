import { useEffect, useMemo, useRef, useState } from "react";
import type { Editor as TiptapEditor } from "@tiptap/core";
import { ChevronLeft, Ellipsis, ExternalLink, Monitor, X } from "lucide-react";
import { Faces, onePerPerson } from "@scholarkit/collab";
import { Sheet, useBack } from "@scholarkit/mobile";
import { Editor } from "@scholarkit/editor/components/Editor";
import { insertFiles } from "@scholarkit/editor/editor/media";
import { linkIndex, linkablePages, relativeHref } from "@scholarkit/editor/lib/links";
import { parentOf } from "@scholarkit/editor/lib/paths";
import { readPage, writePage } from "@scholarkit/editor/lib/page-file";
import { WorkspaceProvider, type Workspace } from "@scholarkit/editor/lib/workspace";
import { t, tn } from "@scholarkit/i18n";
import { readDeck } from "@/slides/deck";
import { SlideView } from "@/slides/SlideView";
import {
  crumbsOf,
  kindLabel,
  phoneOffers,
  titleOf,
  writableOnPhone,
  type PageKind,
} from "@/lib/phone";
import type { Project } from "@/lib/project";
import type { ProjectPresence } from "@/lib/presence";
import { KindIcon } from "./PhoneProject";
import { symbolHost } from "../FindSymbol";
import { shrinkPhoto } from "./photo";
import { WritingBar } from "./WritingBar";

/**
 * A page on the phone (mock 8): back, where the page is, who else is on it; then the page. A page
 * of notes shows its blocks; slides and a poster show what they are, with View, and are edited
 * on a computer or in the browser.
 */
export function PhonePage({
  project,
  path,
  kind,
  remote,
  readOnly,
  write,
  addFiles,
  canAddFiles,
  onEdited,
  fileUrl,
  presence,
  onOpen,
  onBack,
  openInBrowser,
}: {
  project: Project;
  path: string;
  kind: PageKind;
  /** Counts the changes to this page from elsewhere. */
  remote: number;
  readOnly?: boolean;
  write: (path: string, source: string) => void;
  /** Adds files to the project; gives their paths. */
  addFiles: (files: File[]) => Promise<string[]>;
  /** Whether files can be added now: not offline. */
  canAddFiles: boolean;
  /** Called the first time the page is written in, for Recent. */
  onEdited?: (path: string) => void;
  /** An address the window can show a project file at. */
  fileUrl?: (path: string) => Promise<string | null>;
  presence?: ProjectPresence;
  /** Opens another page, as a link in this one does. */
  onOpen: (path: string) => void;
  onBack: () => void;
  openInBrowser?: (path: string) => void;
}) {
  const source = project.pages[path] ?? "";
  const page = useMemo(() => readPage(source), [source]);
  const [menu, setMenu] = useState(false);
  const [viewing, setViewing] = useState(false);
  // The slides are over the page: going back closes them first.
  useBack(viewing, () => setViewing(false), true);
  const pages = project.pages;
  const files = project.files;
  // Slides, posters, quizzes and databases show here and are edited on a computer.
  const writing = !readOnly && writableOnPhone(kind);
  const editorRef = useRef<TiptapEditor | null>(null);
  const [editor, setEditor] = useState<TiptapEditor | null>(null);
  // The editor fills the ref as it mounts, before this runs.
  const shownOnly = shownOnlyKind(kind);
  useEffect(() => setEditor(editorRef.current), [path, shownOnly]);
  const edited = useRef(false);
  useEffect(() => {
    edited.current = false;
  }, [path]);

  const addPhotos = async (picked: File[], at: number) => {
    const shrunk = await Promise.all(picked.map(shrinkPhoto));
    const paths = await addFiles(shrunk);
    const target = editorRef.current;
    if (!paths.length || !target || target.isDestroyed) return;
    const dir = parentOf(path);
    insertFiles(
      target,
      paths.map((added, index) => ({
        href: relativeHref(dir, added),
        name: shrunk[index]?.name ?? added,
        image: true,
      })),
      Math.min(at, target.state.doc.content.size),
    );
  };
  const workspace = useMemo<Workspace>(
    () => ({
      pages: linkablePages({ name: "", folders: [], pages }),
      index: linkIndex(pages),
      active: path,
      openPage: onOpen,
      createPage: () => {},
      files: new Set(files ?? []),
      filesVersion: 0,
      fileUrl: fileUrl ?? (async () => null),
      openFile: () => {},
      addFiles,
      canAddFiles: writing && canAddFiles,
      symbols: symbolHost,
      lessons: true,
    }),
    [pages, files, path, onOpen, fileUrl, addFiles, writing, canAddFiles],
  );
  const people = useMemo(
    () =>
      onePerPerson(
        (presence?.peers ?? [])
          .filter((peer) => peer.page === path)
          .map((peer) => ({
            id: peer.user.id,
            name: peer.user.name,
            where: peer.page,
            photo: peer.user.photo,
          })),
        presence?.me ?? null,
      ),
    [presence, path],
  );
  const slides = useMemo(
    () => (kind === "slides" ? readDeck(page.markdown) : []),
    [kind, page.markdown],
  );

  return (
    <div className="phone-shell">
      <div className="phone-top">
        <header className="cursive-phone-bar">
          <button
            type="button"
            className="phone-round"
            aria-label={t("Back to pages")}
            onClick={onBack}
          >
            <ChevronLeft aria-hidden />
          </button>
          <span className="cursive-phone-crumbs">{crumbsOf(path, source)}</span>
          <Faces people={people} here={path} />
          {openInBrowser && (
            <button
              type="button"
              className="phone-round"
              aria-label={t("More")}
              onClick={() => setMenu(true)}
            >
              <Ellipsis aria-hidden />
            </button>
          )}
        </header>
      </div>
      <div className="phone-scroll cursive-phone-page">
        {shownOnly ? (
          <>
            <h1 className="cursive-phone-page-title">{titleOf(path, source)}</h1>
            <div className="cursive-phone-shown">
              <span className="cursive-phone-shown-icon">
                <KindIcon kind={kind} />
              </span>
              <span className="cursive-phone-shown-text">
                <b>{kindLabel(kind)}</b>
                <span>
                  {kind === "slides"
                    ? tn(
                        slides.length,
                        "1 slide · edit on a computer",
                        "{count} slides · edit on a computer",
                      )
                    : t("Edit on a computer or in the browser")}
                </span>
              </span>
              {kind === "slides" && slides.length > 0 ? (
                <button
                  type="button"
                  className="cursive-phone-view"
                  onClick={() => setViewing(true)}
                >
                  {t("View")}
                </button>
              ) : (
                openInBrowser && (
                  <button
                    type="button"
                    className="cursive-phone-view"
                    onClick={() => openInBrowser(path)}
                  >
                    {t("Open")}
                  </button>
                )
              )}
            </div>
            {kind === "slides" && slides[0] && (
              <button
                type="button"
                className="cursive-phone-slide-preview"
                aria-label={t("View the slides")}
                onClick={() => setViewing(true)}
              >
                <SlideView
                  layout={slides[0].layout}
                  small={slides[0].small}
                  body={slides[0].body}
                  footer={titleOf(path, source)}
                />
              </button>
            )}
          </>
        ) : (
          <WorkspaceProvider value={workspace}>
            <article className="page cursive-phone-doc">
              <h1 className="cursive-phone-page-title">
                {page.title.trim() || titleOf(path, source)}
              </h1>
              {(kind === "database" || kind === "quiz") && (
                <p className="cursive-phone-note">
                  <Monitor aria-hidden />
                  {kind === "database"
                    ? t("Databases are edited on a computer or in the browser.")
                    : t("Quizzes are edited on a computer or in the browser.")}
                </p>
              )}
              <Editor
                key={path}
                markdown={page.markdown}
                remote={remote}
                readOnly={!writing}
                editorRef={editorRef}
                offers={phoneOffers}
                phone
                onChange={(change) => {
                  if (!edited.current) {
                    edited.current = true;
                    onEdited?.(path);
                  }
                  write(
                    path,
                    writePage({
                      ...readPage(project.pages[path] ?? source),
                      markdown: change.markdown,
                    }),
                  );
                }}
              />
            </article>
          </WorkspaceProvider>
        )}
      </div>

      {writing && !shownOnly && (
        <WritingBar
          editor={editor}
          canAddPhotos={canAddFiles}
          onPhotos={(picked, at) => void addPhotos(picked, at)}
        />
      )}

      {viewing && (
        <SlidesViewer
          title={titleOf(path, source)}
          slides={slides}
          onClose={() => setViewing(false)}
        />
      )}

      {menu && openInBrowser && (
        <Sheet title={titleOf(path, source)} onClose={() => setMenu(false)}>
          <ul className="phone-list">
            <li>
              <button
                type="button"
                className="phone-row"
                onClick={() => {
                  setMenu(false);
                  openInBrowser(path);
                }}
              >
                <ExternalLink className="size-5 text-muted-foreground" aria-hidden />
                <span className="flex-1">{t("Open in the browser")}</span>
              </button>
            </li>
          </ul>
        </Sheet>
      )}
    </div>
  );
}

function shownOnlyKind(kind: PageKind): boolean {
  return kind === "slides" || kind === "poster";
}

/** The slides on the whole screen, turned sideways: tap for the next one. */
function SlidesViewer({
  title,
  slides,
  onClose,
}: {
  title: string;
  slides: ReturnType<typeof readDeck>;
  onClose: () => void;
}) {
  const [at, setAt] = useState(0);
  const slide = slides[Math.min(at, slides.length - 1)];
  const step = (by: number) =>
    setAt((now) => Math.max(0, Math.min(slides.length - 1, now + by)));
  return (
    <div className="cursive-phone-slides" role="dialog" aria-modal aria-label={title}>
      <div className="cursive-phone-slides-turn">
        <button
          type="button"
          className="cursive-phone-slides-stage"
          aria-label={t("Next slide")}
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            // The first third goes back, as a tap on the left of a book does.
            const turned = window.innerHeight > window.innerWidth;
            const along = turned
              ? (event.clientY - box.top) / box.height
              : (event.clientX - box.left) / box.width;
            step(along < 1 / 3 ? -1 : 1);
          }}
        >
          <SlideView
            layout={slide.layout}
            small={slide.small}
            body={slide.body}
            footer={title}
            number={at + 1}
          />
        </button>
        <div className="cursive-phone-slides-foot">
          <span>
            {t("Slide {number} of {total}", { number: at + 1, total: slides.length })}
          </span>
          <button
            type="button"
            className="phone-round"
            aria-label={t("Close")}
            onClick={onClose}
          >
            <X aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
