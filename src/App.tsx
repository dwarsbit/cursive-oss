import { BookOpenCheck, History, PanelLeft, Play, Waypoints } from "lucide-react";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ConfirmDialog } from "@scholarkit/editor/components/ConfirmDialog";
import { Mark } from "@/components/Mark";
import { AppLoading } from "@scholarkit/editor/components/AppShell";
import type { Editor as TiptapEditor } from "@tiptap/core";
import { Editor, type EditorChange } from "@scholarkit/editor/components/Editor";
import { mergeMarkdown, type RemoteCaret } from "@scholarkit/editor/editor/collab";
import { newDiagram } from "@scholarkit/editor/editor/diagrams";
import {
  Faces,
  colorFor,
  liveStatus,
  onePerPerson,
  useSettledConnection,
  firstName,
} from "@scholarkit/collab";
import { testedIn } from "@scholarkit/chart-editor/host";
import { useDiagramEditor } from "@scholarkit/diagrams";
import { useChartHere } from "@/lib/chart";
import { moleculeNames, useMoleculeHere } from "@/lib/molecule";
import { formulaServer, useFormulaHere } from "@/lib/formula";
import { dialogFor, useWorks } from "./works/use-works";
import type { RemoteCursor } from "@scholarkit/collab/codemirror";
import { MarkdownEditor } from "@scholarkit/editor/components/MarkdownEditor";
import { PageProperties } from "@scholarkit/editor/components/PageProperties";
import { EntryProperties } from "@scholarkit/editor/components/DatabaseView";
import {
  databaseOf,
  entriesFolder,
  fromCsv,
  isDatabase,
  fieldName,
  joinEntryProperties,
  newEntry,
  readDatabase,
  readEntries,
  setEntryValue,
  setValue,
  splitEntryProperties,
  writeDatabase,
  type CellValue,
  type DatabaseSettings,
  type Field,
} from "@scholarkit/editor/lib/database";
import { saveExport } from "@/export/save";
import { symbolHost } from "@/components/FindSymbol";
import { clampWidth, Sidebar } from "@/components/Sidebar";
import type { DropPlace } from "@/lib/tree-drag";
import { Dialog } from "@scholarkit/editor/components/Dialog";
import { SettingsDialog } from "@/components/SettingsDialog";
import { ShareMenu } from "@/components/ShareMenu";
import { Backlinks } from "@scholarkit/editor/components/PageLinks";
import { FindBar } from "@/components/Search";
import { SearchDialog } from "@scholarkit/editor/components/SearchDialog";
import { IndexSearch } from "@scholarkit/search/indexed";
import { MemorySearch } from "@scholarkit/search/memory";
import { pageEntries } from "@scholarkit/editor/lib/page-entries";
import { HistoryDialog } from "@/components/HistoryDialog";
import { PageMap } from "@/components/PageMap";
import { ProjectMap } from "@/components/ProjectMap";
import { projectGraph } from "@scholarkit/editor/lib/graph";
import type { PageSnapshot } from "@/lib/page-history";
import { theme } from "@/lib/theme";
import { ExportDialog } from "@/export/ExportDialog";
import { ReferencesProvider } from "@scholarkit/editor/references/context";
import { STYLE_KEY, styleOfProperties } from "@scholarkit/editor/references/styles";
import { setTextProperty } from "@scholarkit/editor/lib/properties";
import {
  addToFence,
  toBibliographyFence,
  writeBibliography,
  type Reference,
} from "@scholarkit/editor/references/reference";
import { cn } from "@scholarkit/editor/lib/cn";
import { useFaded } from "@scholarkit/editor/lib/fade";
import { rememberWritten } from "@scholarkit/editor/lib/activation";
import type { ProjectPresence } from "@/lib/presence";
import {
  plainText,
  readPage,
  writePage,
  type Page,
} from "@scholarkit/editor/lib/page-file";
import {
  countWords,
  loadClosedFolders,
  loadMapOpen,
  loadMode,
  loadOpenPage,
  loadSidebarWidth,
  saveClosedFolders,
  saveSidebarWidth,
  saveMode,
  saveOpenPage,
  type Mode,
  saveMapOpen,
} from "@/lib/prefs";
import type { PageChange } from "@scholarkit/editor/lib/project-doc";
import {
  ancestorsOf,
  applyChanges,
  baseName,
  buildTree,
  countPages,
  fileNameFor,
  freeFilePath,
  freePath,
  untitledPath,
  orderPages,
  parentOf,
  removeFrom,
  renameIn,
  rowsIn,
  type Project,
  type ProjectStore,
  type TreeNode,
} from "@/lib/project";
import { dragWindow, shortcut } from "@scholarkit/editor/lib/platform";
import {
  backlinks,
  linkIndex,
  linkablePages,
  rebaseLinks,
  retargetLinks,
  retitledLinks,
} from "@scholarkit/editor/lib/links";
import {
  WorkspaceProvider,
  type DatabaseHost,
  type DatabaseStart,
  type SitesHost,
  type Workspace,
} from "@scholarkit/editor/lib/workspace";
import {
  ConnectedDatabaseView,
  NewDatabasePanel,
} from "@scholarkit/editor/components/DatabaseBlock";
import {
  DATABASE_TEMPLATES,
  startSettings,
} from "@scholarkit/editor/lib/database-templates";
import { openFind } from "@scholarkit/editor/lib/find";
import {
  emptySlide,
  isPresentation,
  NEW_PRESENTATION,
  readDeck,
  slideTitle,
  writeDeck,
} from "@/slides/deck";
import { Presenter } from "@/slides/Presenter";
import { SlideStage } from "@/slides/SlideStage";
import type { PosterSite } from "@/posters/qr";
import { PosterStage } from "@/posters/PosterStage";
import {
  dismissTask,
  samePlace,
  setOpenProject,
  taskResult,
  TaskTray,
  type TaskInfo,
  type TaskPlace,
} from "@scholarkit/account-menu";
import { DraftBanner } from "@/drafts/DraftBanner";
import { DraftDialog } from "@/drafts/DraftDialog";
import { pageName } from "@/lib/project";
import {
  draftOf,
  draftOfTask,
  draftSources,
  draftTask,
  keepDraft,
  type DraftOptions,
} from "@/drafts/draft";
import { numbersNotIn, readPaper } from "@/drafts/paper";
import { isPoster, NEW_POSTER } from "@/posters/poster";
import { useDeck } from "@/slides/use-deck";
import { formatNumber, t, tn } from "@scholarkit/i18n";
import type { WritingChecks } from "@scholarkit/writing";
import {
  startWork,
  suggestWith,
  type CitationMark,
  type CitationModel,
  type SendTurn,
  type TeamAi,
  usePlusNeeded,
} from "@scholarkit/assistant";
import { CitationCheckDock } from "@/components/CitationCheck";
import { testsOnPage } from "@/lib/number-check";
import { useDrawnMarks, useReferenceMarks } from "@/components/ReferenceMarks";
import { PaperMarksProvider } from "@scholarkit/editor/references/paper-marks";
import type { MemoryHere } from "@scholarkit/editor/lib/memory";
import type { Usage } from "@scholarkit/editor/lib/account";
import { addReference } from "@scholarkit/editor/components/CiteMenu";
import {
  foundWork,
  lookUp,
  paperDetails,
  paperSearch,
  type FoundPaper,
} from "@scholarkit/editor/references/lookup";
import { citedKeys, pageReferences } from "@scholarkit/editor/references/reference";
import {
  AskAssistantButton,
  AssistantDock,
  AssistantFloatingLayer,
  AssistantMenuLayer,
  sourceInfo,
  type AssistantProps,
  type ReadSelection,
} from "@/components/Assistant";
import {
  CursiveChat,
  useChat,
  type ChatHost,
  type Selection,
} from "@/lib/assistant/chat";
import {
  assistantSnapshot,
  isLocalUrl,
  OUR_MODEL,
  ownReady,
  providerLabel,
  saveAssistant,
  sourceOf,
  subscribeAssistant,
} from "@/lib/assistant/providers";
import { ownTurn } from "@/lib/assistant/transport";
import { replaceIn } from "@/lib/assistant/tools";
import { fillTask } from "@/lib/assistant/fill";

/** Cursive's first real step (activation, for Insights): words of your own on this many pages. */
const ACTIVATION_PAGES = 3;
const ACTIVATION_WORDS = 20;

const MODES: Array<{ id: Mode; label: string; hint: string }> = [
  { id: "visual", label: t("Visual"), hint: t("The page as blocks") },
  { id: "markdown", label: t("Markdown"), hint: t("The page as its Markdown file") },
];

/** What deleting a page or folder does, said before it happens. */
function deleteQuestion(node: TreeNode, place: ProjectStore["place"]): string {
  const pages = countPages(node);
  if (node.database) {
    const entries = pages - 1;
    if (place === "disk")
      return tn(
        entries,
        "The database and its entry are moved to the trash on your computer.",
        "The database and its {count} entries are moved to the trash on your computer.",
      );
    return tn(
      entries,
      "The database and its entry are removed from this project. You can't undo this.",
      "The database and its {count} entries are removed from this project. You can't undo this.",
    );
  }
  if (place === "disk")
    return node.kind === "page"
      ? t("The page is moved to the trash on your computer.")
      : pages === 0
        ? t("The folder is moved to the trash on your computer.")
        : tn(
            pages,
            "The folder and the page in it are moved to the trash on your computer.",
            "The folder and the {count} pages in it are moved to the trash on your computer.",
          );
  return node.kind === "page"
    ? t("The page is removed from this project. You can't undo this.")
    : pages === 0
      ? t("The folder is removed from this project. You can't undo this.")
      : tn(
          pages,
          "The folder and the page in it are removed from this project. You can't undo this.",
          "The folder and the {count} pages in it are removed from this project. You can't undo this.",
        );
}

/** The project of a store without an account or a folder, such as the sample. */
const HERE: TaskPlace = { device: "here" };

const SAVED: Record<ProjectStore["place"], string> = {
  disk: t("Saved"),
  browser: t("Saved in this browser"),
  account: t("Saved in your account"),
};

/** What the app says about saving and syncing, when it has more to say than "Saved". */
export interface Status {
  text: string;
  /** Something needs attention: shown with the warning dot. */
  warn?: boolean;
  /** All saved and synced: the line fades after a moment, as "Saved" does. */
  done?: boolean;
}

/** The works every page keeps in its references, once each, by key. */
function citationsIn(
  pages: Record<string, string>,
): Array<{ key: string; label: string }> {
  const works = new Map<string, string>();
  for (const source of Object.values(pages))
    for (const ref of pageReferences(readPage(source).markdown))
      if (!works.has(ref.key))
        works.set(
          ref.key,
          [ref.author[0]?.split(",")[0], ref.year, ref.title]
            .filter(Boolean)
            .join(", "),
        );
  return [...works]
    .map(([key, label]) => ({ key, label }))
    .sort((a, b) => a.key.localeCompare(b.key));
}

/** The first page of a tree, top to bottom. */
function firstPage(nodes: TreeNode[]): string | null {
  for (const node of nodes) {
    const path = node.kind === "page" ? node.path : firstPage(node.children);
    if (path) return path;
  }
  return null;
}

/** A button in the header that shows only its icon; the name is its tooltip. */
function HeaderIcon({
  label,
  on,
  onClick,
  children,
}: {
  label: string;
  /** For what opens and closes: whether it is open. */
  on?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={cn(
        "relative inline-flex size-7 flex-none items-center justify-center rounded-md",
        on
          ? "bg-tint-soft text-tint-foreground"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
      aria-label={label}
      aria-pressed={on}
      title={label}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export default function App({
  store,
  firstOpen,
  onSwitchProject,
  switchLabel = t("All projects"),
  switcher,
  name,
  onRenameProject,
  onShare,
  onPublish,
  actions,
  accountSettings,
  sync,
  status,
  presence,
  assistant,
  posterSite = null,
  activation,
  writing,
  onOpenWork,
  place = HERE,
  openPage,
  sites,
}: {
  store: ProjectStore;
  /** Opens a picture of the project in the small app it was made in, such as Automata. */
  onOpenWork?: (path: string) => void;
  /** The published sites below the project's own. Keep it the same object. */
  sites?: SitesHost;
  /**
   * Cursive's first real step, signed in: ACTIVATION_WORDS of your own typed on ACTIVATION_PAGES
   * pages. `project` tells this project's pages from another's on this device.
   */
  activation?: { project: string; report: () => void };
  /** The spelling and grammar checks of this project. */
  writing?: WritingChecks;
  /** The project's site, for a poster's QR code; null where the project has none, as in the demo. */
  posterSite?: PosterSite | null;
  /** The page a new visitor sees first. */
  firstOpen?: string;
  /** Opens another project, where the app can. */
  onSwitchProject?: () => void;
  switchLabel?: string;
  /** The app's icon with the list of Scholarkit's apps, at the top left. */
  switcher?: React.ReactNode;
  /** The project's name as the account has it now: it can be renamed elsewhere while it is open. */
  name?: string;
  /** Gives the project another name, where the app can. Rejects with why not. */
  onRenameProject?: (name: string) => Promise<void>;
  /** Shares the project with others, where the project lives in an account or can move there. */
  onShare?: () => void;
  /** Publishes the project as a site, for who may. */
  onPublish?: () => void;
  /**
   * Buttons at the end of the header, such as the account. A
   * function puts the assistant's Ask button among them, next to the
   * account; otherwise it goes before them.
   */
  actions?: React.ReactNode | ((ask: React.ReactNode) => React.ReactNode);
  /** The Account section of the settings: the account's card, or signing in. */
  accountSettings?: React.ReactNode;
  /** The switch that syncs the projects on this computer with the account: the desktop app's, signed in. */
  sync?: { on: boolean; set: (on: boolean) => void };
  status?: Status;
  /** Who else has the project open, where the project lives in the account. */
  presence?: ProjectPresence;
  /**
   * The assistant on our model, the month's use of it and its memory in this project: there with
   * an account.
   */
  assistant?: {
    turn: SendTurn;
    usage: () => Promise<Usage | null>;
    memory?: MemoryHere;
    onPlans?: () => void;
    /** What the project's team allows for AI; missing when no team shares it. */
    ai?: TeamAi;
  };
  /** Where the list of work in the background has this project, in every app. */
  place?: TaskPlace;
  /** Opens another page of Scholarkit, outside this app. */
  openPage?: (path: string) => void;
}) {
  // What happens in the open project shows in it: its notifications get no card here.
  const accountProject = place?.project ?? null;
  useEffect(() => {
    setOpenProject(accountProject);
    return () => setOpenProject(null);
  }, [accountProject]);
  const [project, setProject] = useState<Project | null>(null);
  // The project as of the last change, also before the screen shows it:
  // changes from elsewhere can arrive several at a time.
  const fresh = useRef<Project | null>(null);
  const commit = (next: Project) => {
    fresh.current = next;
    setProject(next);
  };
  const [active, setActive] = useState<string | null>(null);
  // Counts the changes to the project's files, so images show their new bytes.
  const [filesVersion, setFilesVersion] = useState(0);
  // The open page's title and path as links last knew them.
  const linked = useRef<{ path: string; title: string } | null>(null);
  // Counts the times a page or a mode was opened: each one starts a fresh editor.
  const [opened, setOpened] = useState(0);
  // Counts the changes to the open page from elsewhere: the editor brings each one in.
  const [remote, setRemote] = useState(0);
  const pageEditor = useRef<TiptapEditor | null>(null);
  const [mode, setMode] = useState(loadMode);
  const [closed, setClosed] = useState(() => new Set(loadClosedFolders()));
  const [renaming, setRenaming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<TreeNode | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  /** The settings section on show, or null while the settings are closed. */
  const [settings, setSettings] = useState<string | null>(null);
  // The find bar of the open page, and the search of the project.
  const [finding, setFinding] = useState<{ text: string; replace: boolean } | null>(
    null,
  );
  const [searching, setSearching] = useState<string | null>(null);
  // Search: the pages in the index on disk in the desktop app, in memory in the
  // browser, kept up to date while the search is open.
  const searchEngine = useMemo(
    () => (store.searchIndex ? new IndexSearch(store.searchIndex) : new MemorySearch()),
    [store],
  );
  const [searchVersion, setSearchVersion] = useState(0);
  const searchOpen = searching !== null;
  const pagesToSearch = searchOpen ? project?.pages : undefined;
  useEffect(() => {
    if (!pagesToSearch) return;
    let current = true;
    void searchEngine.set(pageEntries(pagesToSearch)).then(() => {
      if (current) setSearchVersion((version) => version + 1);
    });
    return () => {
      current = false;
    };
  }, [searchEngine, pagesToSearch]);
  const [showHistory, setShowHistory] = useState(false);
  const [mapOpen, setMapOpen] = useState(loadMapOpen);
  // The map of the whole project shows instead of the page.
  const [mapView, setMapView] = useState(false);
  // The slide a presentation opens at: the one picked in the sidebar.
  const [startSlide, setStartSlide] = useState(0);
  const [sidebarWidth, setSidebarWidth] = useState(() =>
    clampWidth(loadSidebarWidth()),
  );
  const focusEditor = useRef<(() => void) | null>(null);
  const focusEditorEnd = useRef<(() => void) | null>(null);
  const titleInput = useRef<HTMLInputElement>(null);
  // Changes from elsewhere that arrived before the project was loaded.
  const early = useRef<PageChange[]>([]);

  useEffect(() => {
    let current = true;
    store.load().then(
      (loaded) => {
        if (!current) return;
        const { project: latest } = applyChanges(loaded, early.current);
        early.current = [];
        const wanted = [loadOpenPage(), firstOpen].find(
          (path) => path && path in latest.pages,
        );
        commit(latest);
        setActive(wanted ?? firstPage(buildTree(latest)));
      },
      (error: unknown) =>
        current && setProblem(error instanceof Error ? error.message : String(error)),
    );
    return () => {
      current = false;
    };
  }, [store, firstOpen]);

  /** Runs a change in the store and says so when it fails. */
  const persist = (work: Promise<void>) =>
    work.then(
      () => setProblem(null),
      (error: unknown) =>
        setProblem(error instanceof Error ? error.message : String(error)),
    );

  // Pages changed elsewhere, on another computer, in another window or
  // by someone you share the project with, come into the open project.
  // The open page's editor brings the change in and keeps your caret; a
  // presentation starts afresh.
  const takeChanges = useRef<(changes: PageChange[]) => void>(() => {});
  useEffect(() => {
    takeChanges.current = (changes) => {
      const project = fresh.current;
      if (!project) {
        early.current.push(...changes);
        return;
      }
      const { project: next, writes } = applyChanges(project, changes);
      commit(next);
      for (const [path, file] of writes) void persist(store.writePage(path, file));
      if (active && active in next.pages) {
        const now = next.pages[active]!;
        if (now === project.pages[active]) return;
        const shown = readPage(now);
        if (mode === "visual" && (isPresentation(shown) || isPoster(shown))) {
          setOpened((n) => n + 1);
          return;
        }
        // Right away, so a key pressed before the next render builds on it.
        if (mode === "visual" && pageEditor.current) {
          mergeMarkdown(pageEditor.current, readPage(now).markdown);
        }
        setRemote((n) => n + 1);
        return;
      }
      // The open page is gone: it was moved when its text is new on another path.
      const moved = active
        ? changes.find(
            (change) => change.base === null && change.text === project.pages[active],
          )
        : undefined;
      const path = moved?.path ?? firstPage(buildTree(next));
      setActive(path);
      setOpened((n) => n + 1);
      if (path) saveOpenPage(path);
    };
  });
  useEffect(
    () => store.subscribe?.((changes) => takeChanges.current(changes)),
    [store],
  );

  // Renamed elsewhere, such as on the phone.
  const takeName = useRef<(name: string) => void>(() => {});
  useEffect(() => {
    takeName.current = (name) => {
      const current = fresh.current;
      if (current && current.name !== name) commit({ ...current, name });
    };
  });
  useEffect(() => {
    if (name) takeName.current(name);
  }, [name]);
  useEffect(
    () =>
      store.onFiles?.((files) => {
        if (fresh.current) commit({ ...fresh.current, files });
        setFilesVersion((n) => n + 1);
      }),
    [store],
  );

  // Links name the open page by its title as it was when the page was opened.
  useEffect(() => {
    const source = active ? fresh.current?.pages[active] : undefined;
    if (!active || source === undefined || linked.current?.path === active) return;
    linked.current = { path: active, title: readPage(source).title.trim() };
  }, [active]);

  // Where you are, for the others: the open page, and your caret in the view you have it in.
  const share = presence?.share;
  const view = mode === "visual" ? "visual" : "markdown";
  // The diagram open in the diagram editor, which the others see on the diagram itself.
  const [drawing, setDrawing] = useState<string | null>(null);
  useEffect(() => {
    share?.({ page: active, view, anchor: null, head: null, diagram: drawing });
  }, [share, active, view, drawing]);
  const shareSelection = ({ anchor, head }: { anchor: number; head: number }) =>
    share?.({ page: active, view: "visual", anchor, head, diagram: drawing });
  const shareSourceSelection = ({ anchor, head }: { anchor: number; head: number }) =>
    share?.({ page: active, view: "markdown", anchor, head, diagram: drawing });
  const peers = presence?.peers;
  const me = presence?.me ?? null;
  // The others on this page in the same view as you; your own other windows don't count.
  const here = useMemo(
    () =>
      (peers ?? []).filter(
        (peer) =>
          peer.user.id !== me &&
          peer.page === active &&
          peer.view === view &&
          peer.anchor !== null &&
          peer.head !== null,
      ),
    [peers, me, active, view],
  );
  const others = useMemo<RemoteCaret[]>(
    () =>
      here.map((peer) => ({
        id: String(peer.clientId),
        name: peer.user.name,
        color: colorFor(peer.user.id),
        anchor: peer.anchor!,
        head: peer.head!,
      })),
    [here],
  );
  const sourceOthers = useMemo<RemoteCursor[]>(
    () =>
      here.map((peer) => ({
        id: peer.clientId,
        name: peer.user.name,
        color: colorFor(peer.user.id),
        anchor: peer.anchor!,
        head: peer.head!,
      })),
    [here],
  );
  // Everyone else in the project, once each, and what the status line says about them.
  const people = useMemo(
    () =>
      onePerPerson(
        (peers ?? []).map((peer) => ({
          id: peer.user.id,
          name: peer.user.name,
          where: peer.page,
          photo: peer.user.photo,
        })),
        me,
      ),
    [peers, me],
  );
  const connection = useSettledConnection(presence?.connection ?? "connected");
  const live = presence
    ? liveStatus({
        names: people.map((person) => person.name),
        connection,
      })
    : null;

  const statusText = problem
    ? t("Not saved. {problem}", { problem })
    : status?.warn
      ? status.text
      : (live?.text ?? status?.text ?? SAVED[store.place]);
  // "Saved" and "Saved and synced" fade after a moment; what needs attention stays.
  const savedFaded = useFaded(
    statusText,
    !problem && !live && (!status || status.done === true),
  );

  const tree = useMemo(() => (project ? buildTree(project) : []), [project]);
  // The presentations, each with what its slides are called, and the posters.
  const { decks, posters } = useMemo(() => {
    const found = new Map<string, string[]>();
    const sheets = new Set<string>();
    for (const [path, file] of Object.entries(project?.pages ?? {})) {
      const page = readPage(file);
      if (isPresentation(page)) {
        found.set(path, readDeck(page.markdown).map(slideTitle));
      } else if (isPoster(page)) {
        sheets.add(path);
      }
    }
    return { decks: found, posters: sheets };
  }, [project]);
  const source = project && active ? (project.pages[active] ?? null) : null;
  const page = useMemo(() => (source === null ? null : readPage(source)), [source]);
  const words = useMemo(
    () => (page ? countWords(plainText(page.markdown)) : 0),
    [page],
  );

  // Activation: the pages typed in this window, with their words when typing started, so a
  // template's text isn't your own; and the pages already counted.
  const typedFrom = useRef(new Map<string, number>());
  const counted = useRef(new Set<string>());
  const typed = () => {
    if (active && !typedFrom.current.has(active)) typedFrom.current.set(active, words);
  };
  useEffect(() => {
    if (!activation || !active || counted.current.has(active)) return;
    const from = typedFrom.current.get(active);
    if (from === undefined || words - from < ACTIVATION_WORDS) return;
    counted.current.add(active);
    const pages = rememberWritten("cursive", `${activation.project}/${active}`);
    if (pages >= ACTIVATION_PAGES) activation.report();
  }, [activation, active, words]);

  /**
   * Changes the open page. A function gets the page as it is now, so a
   * change that arrives while the project changes elsewhere (a page
   * moved in the sidebar) builds on the latest file.
   */
  const update = (change: Page | ((current: Page) => Page)) => {
    const latest = fresh.current;
    const source = latest && active ? latest.pages[active] : undefined;
    if (!latest || !active || source === undefined) return;
    const file = writePage(
      typeof change === "function" ? change(readPage(source)) : change,
    );
    if (file === source) return;
    commit({ ...latest, pages: { ...latest.pages, [active]: file } });
    void persist(store.writePage(active, file));
  };

  /**
   * Names the open page's file after its title, once the title is
   * typed. Returns the project as it is after that.
   */
  const syncFileName = (): Project | null => {
    if (!project || !active || !page?.title.trim()) return retitleLinks(project);
    const wanted = freePath(
      project,
      parentOf(active),
      fileNameFor(page.title),
      ".md",
      active,
    );
    if (wanted === active) return retitleLinks(project);
    let renamed = renameIn(project, active, wanted);
    commit(renamed);
    setActive(wanted);
    saveOpenPage(wanted);
    void persist(store.rename(active, wanted));
    renamed = moveEntries(renamed, project, active, wanted);
    return retitleLinks(renamed, wanted);
  };

  /**
   * After a database's page moved: its folder of entries moves along, to
   * the folder of its new name. `before` is the project before the move.
   */
  const moveEntries = (
    current: Project,
    before: Project,
    from: string,
    to: string,
  ): Project => {
    const source = current.pages[to];
    const oldFolder = entriesFolder(from);
    const newFolder = entriesFolder(to);
    const hasEntries =
      before.folders.includes(oldFolder) ||
      Object.keys(before.pages).some((path) => path.startsWith(`${oldFolder}/`));
    if (
      source === undefined ||
      !isDatabase(source) ||
      !hasEntries ||
      oldFolder === newFolder
    )
      return current;
    let moved = renameIn(current, oldFolder, newFolder);
    commit(moved);
    void persist(store.rename(oldFolder, newFolder));
    for (const page of Object.keys(before.pages)) {
      if (page.startsWith(`${oldFolder}/`))
        moved = relink(
          moved,
          before.pages,
          page,
          newFolder + page.slice(oldFolder.length),
        );
    }
    return moved;
  };

  /**
   * After the open page got another title or path: links in other pages
   * that named it the old way name it the new way. Returns the project
   * with those pages changed.
   */
  const retitleLinks = (current: Project | null, path = active): Project | null => {
    const known = linked.current;
    if (!current || !path || !known || !(path in current.pages)) return current;
    linked.current = { path, title: readPage(current.pages[path]).title.trim() };
    return writeLinks(current, retitledLinks(current.pages, known, path));
  };

  /** Writes the pages whose links to a page that moved or got a new title must change. */
  const relink = (
    current: Project,
    before: Record<string, string>,
    from: string,
    to: string,
  ): Project => writeLinks(current, retargetLinks(before, current.pages, from, to));

  /** Writes the pages whose links changed. */
  const writeLinks = (current: Project, writes: Array<[string, string]>): Project => {
    if (!writes.length) return current;
    const next = {
      ...current,
      pages: { ...current.pages, ...Object.fromEntries(writes) },
    };
    commit(next);
    for (const [file, text] of writes) void persist(store.writePage(file, text));
    return next;
  };

  /** Gives the open page another citation style: APA, the default, needs no line. */
  const setStyle = (id: string) =>
    update((current) => ({
      ...current,
      properties: setTextProperty(
        current.properties,
        STYLE_KEY,
        id === "apa" ? null : id,
      ),
    }));

  /** Puts the open page back as a snapshot has it; the page as it is now is kept first. */
  const restoreSnapshot = async (snapshot: PageSnapshot) => {
    const history = store.history;
    if (!active || !history) return;
    if (history.restore) {
      // The store puts it back; the change arrives like one from elsewhere.
      await history.restore(active, snapshot);
      return;
    }
    await history.keep?.(active, snapshot.source);
    const latest = fresh.current;
    if (!latest || !(active in latest.pages)) return;
    commit({ ...latest, pages: { ...latest.pages, [active]: snapshot.source } });
    setOpened((n) => n + 1);
    await store.writePage(active, snapshot.source);
  };

  const open = (path: string, slide = 0) => {
    if (path !== active) {
      syncFileName();
      setStartSlide(slide);
      setActive(path);
      setOpened((n) => n + 1);
      saveOpenPage(path);
    }
    setMapView(false);
    setNavOpen(false);
  };

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    syncFileName();
    setMode(next);
    setOpened((n) => n + 1);
    saveMode(next);
  };

  // Cmd/Ctrl + / switches between the two modes. It is caught on the
  // way down, before an editor reads the keys as its own shortcut.
  const toggleMode = useRef(() => {});
  useEffect(() => {
    toggleMode.current = () => switchMode(mode === "visual" ? "markdown" : "visual");
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "/" && (event.metaKey || event.ctrlKey) && !event.altKey) {
        event.preventDefault();
        event.stopPropagation();
        toggleMode.current();
      }
      // Cmd/Ctrl + P exports: printing the window itself shows the app, not the page.
      if (
        event.key.toLowerCase() === "p" &&
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey
      ) {
        event.preventDefault();
        event.stopPropagation();
        setExporting(true);
      }
      // Cmd/Ctrl + F finds in the page, with Shift it searches the project.
      if (
        event.key.toLowerCase() === "f" &&
        (event.metaKey || event.ctrlKey) &&
        !event.altKey
      ) {
        event.preventDefault();
        event.stopPropagation();
        const selected = window.getSelection()?.toString().trim() ?? "";
        const text = selected.includes("\n") ? "" : selected;
        if (event.shiftKey) setSearching(text);
        else openFind(text || undefined);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  // The find bar opens on request: from the keys, or from the search.
  useEffect(() => {
    const show = (event: Event) => {
      const { text, replace } = (
        event as CustomEvent<{ text?: string; replace?: boolean }>
      ).detail;
      setFinding((current) => ({
        text: text ?? current?.text ?? "",
        replace: Boolean(replace) || Boolean(current?.replace),
      }));
    };
    window.addEventListener("cursive:find", show);
    return () => window.removeEventListener("cursive:find", show);
  }, []);

  // The citation menu asks for the settings when Zotero isn't set up.
  useEffect(() => {
    const show = () => setSettings("sources");
    window.addEventListener("cursive:settings", show);
    return () => window.removeEventListener("cursive:settings", show);
  }, []);

  const setFolderOpen = (path: string, isOpen: boolean) => {
    const next = new Set(closed);
    if (isOpen) next.delete(path);
    else next.add(path);
    setClosed(next);
    saveClosedFolders([...next]);
  };

  const newPage = (folder: string, file = "", title = "") => {
    const current = syncFileName();
    if (!current) return;
    const path = title
      ? freePath(current, folder, fileNameFor(title), ".md")
      : untitledPath(current, folder, t("Untitled"));
    commit({ ...current, pages: { ...current.pages, [path]: file } });
    setActive(path);
    // The page open before can have had this same path until it got its title.
    linked.current = { path, title: readPage(file).title.trim() };
    setOpened((n) => n + 1);
    setMode("visual");
    saveOpenPage(path);
    if (folder) setFolderOpen(folder, true);
    setNavOpen(false);
    setStartSlide(0);
    void persist(store.writePage(path, file));
    // A page's title is typed on the page, a presentation's in the sidebar.
    if (file === NEW_PRESENTATION) setRenaming(path);
    // A poster's title is typed on the poster, which puts the caret there.
    else if (file === NEW_POSTER) return;
    else if (title) requestAnimationFrame(() => focusEditor.current?.());
    else requestAnimationFrame(() => titleInput.current?.focus());
  };

  /** Adds files to the project's attachments folder. Gives their paths, in the same order. */
  const addFiles = async (files: File[]): Promise<string[]> => {
    if (!store.writeFile) return [];
    const paths: string[] = [];
    for (const file of files) {
      const current = fresh.current;
      if (!current) break;
      // A pasted picture has no name of its own.
      const stamp = new Date()
        .toISOString()
        .slice(0, 19)
        .replace("T", " ")
        .replace(/:/g, ".");
      const name = /^image\.\w+$/i.test(file.name)
        ? `Pasted image ${stamp}${file.name.slice(file.name.lastIndexOf("."))}`
        : file.name || `File ${stamp}`;
      const path = freeFilePath(current, name);
      try {
        await store.writeFile(path, file);
      } catch (error) {
        setProblem(error instanceof Error ? error.message : String(error));
        continue;
      }
      const latest = fresh.current ?? current;
      commit({ ...latest, files: [...(latest.files ?? []), path].sort() });
      paths.push(path);
    }
    if (paths.length) {
      setFilesVersion((n) => n + 1);
      setProblem(null);
    }
    return paths;
  };

  /** Replaces a file of the project, or puts it back. */
  const replaceFile = async (path: string, data: Blob) => {
    await store.writeFile?.(path, data);
    const latest = fresh.current;
    if (latest && !latest.files?.includes(path)) {
      commit({ ...latest, files: [...(latest.files ?? []), path].sort() });
    }
    setFilesVersion((n) => n + 1);
  };

  // The assistant: where it runs and whether it can answer now.
  const assistantSettings = useSyncExternalStore(subscribeAssistant, assistantSnapshot);
  const signedIn = Boolean(assistant);
  const ours = sourceOf(assistantSettings, signedIn) === "scholarkit";
  const [chat] = useState(
    () => new CursiveChat({ papers: signedIn, lookUp: signedIn }),
  );
  const chatState = useChat(chat);
  const answering = sourceInfo(
    assistantSettings,
    signedIn,
    chatState.usage,
    ownReady(assistantSettings),
    assistant?.ai,
  );
  const answers = (): SendTurn | null =>
    ours
      ? (assistant?.turn ?? null)
      : ownReady(assistantSettings)
        ? ownTurn(assistantSettings)
        : null;

  // Diagrams: pictures in the attachments folder that open again in the diagram editor.
  const drawnBy = useCallback(
    (path: string) => {
      const peer = peers?.find((peer) => peer.diagram === path && peer.user.id !== me);
      return peer ? firstName(peer.user.name) : null;
    },
    [peers, me],
  );
  const plusNeeded = usePlusNeeded(true);
  const readFile = async (path: string) => {
    const url = await store.fileUrl?.(path);
    if (!url) throw new Error(path);
    const response = await fetch(url);
    if (!response.ok) throw new Error(path);
    return response.text();
  };
  const diagramEditor = useDiagramEditor({
    read: readFile,
    save: async (path, svg, name) => {
      const file = new File([svg], `${name}.figure.svg`, { type: "image/svg+xml" });
      if (path) {
        await replaceFile(path, file);
        return path;
      }
      const [made] = await addFiles([file]);
      if (!made) throw new Error(t("The diagram couldn’t be saved. Try again."));
      return made;
    },
    pictures: {
      list: () => fresh.current?.files ?? [],
      read: async (path) => {
        const url = await store.fileUrl?.(path);
        if (!url) throw new Error(path);
        return (await fetch(url)).blob();
      },
    },
    assistant: {
      send: answers,
      model: answering.label,
      plan: chatState.usage?.plan ?? null,
      blocked: answering.plus
        ? plusNeeded
        : answering.blocked === null
          ? null
          : { words: answering.blocked },
      onAnswered: () => void chat.refreshUsage(),
    },
    editing: drawnBy,
    onEditing: setDrawing,
    onProblem: setProblem,
  });
  const { create: createDiagram, edit: editDiagram } = diagramEditor;
  const drawingNow = diagramEditor.dialog !== null;
  useEffect(() => {
    // The month's use says whether the assistant can draw on our model.
    if (drawingNow && ours) void chat.refreshUsage();
  }, [drawingNow, ours, chat]);
  // Plots: pictures in the attachments folder that hold their formulas.
  const formula = useFormulaHere({
    read: readFile,
    save: async (path, { svg }) => {
      const file = new File([svg], `${t("Plot")}.formula.svg`, {
        type: "image/svg+xml",
      });
      if (path) {
        await replaceFile(path, file);
        return path;
      }
      const [made] = await addFiles([file]);
      if (!made) throw new Error(t("The plot couldn’t be saved. Try again."));
      return made;
    },
    server: formulaServer(),
    tint: "#9a4a1c",
    words: () => ({ add: t("Add below") }),
    editing: drawnBy,
    onEditing: setDrawing,
    onProblem: setProblem,
  });
  const [FormulaCard, editPlot] = [formula?.Card, formula?.edit];

  // Charts: pictures in the attachments folder that hold their tables.
  const chart = useChartHere({
    read: readFile,
    save: async (path, { svg, name }) => {
      const file = new File([svg], `${name || t("Chart")}.chart.svg`, {
        type: "image/svg+xml",
      });
      if (path) {
        await replaceFile(path, file);
        return path;
      }
      const [made] = await addFiles([file]);
      if (!made) throw new Error(t("The chart couldn’t be saved. Try again."));
      return made;
    },
    editing: drawnBy,
    onEditing: setDrawing,
    onProblem: setProblem,
  });
  const [makeChart, editChart, chartChanged] = [
    chart?.make,
    chart?.edit,
    chart?.changed,
  ];

  // Molecules and reactions: pictures in the attachments folder that hold their drawing.
  const molecule = useMoleculeHere({
    read: readFile,
    save: async (path, { svg, name }) => {
      const file = new File([svg], `${name}.molecule.svg`, { type: "image/svg+xml" });
      if (path) {
        await replaceFile(path, file);
        return path;
      }
      const [made] = await addFiles([file]);
      if (!made) throw new Error(t("The molecule couldn’t be saved. Try again."));
      return made;
    },
    lookup: moleculeNames,
    editing: drawnBy,
    onEditing: setDrawing,
    onProblem: setProblem,
  });
  const [makeMolecule, editMolecule] = [molecule?.make, molecule?.edit];

  // Automata, grammars, truth tables and proofs, which open again in the dialog of Automata or Logic.
  const works = useWorks({
    read: readFile,
    save: async (path, svg, name) => {
      const file = new File([svg], name, { type: "image/svg+xml" });
      if (path) {
        await replaceFile(path, file);
        return path;
      }
      const [made] = await addFiles([file]);
      if (!made) throw new Error(t("The picture couldn’t be saved. Try again."));
      return made;
    },
    editing: drawnBy,
    onEditing: setDrawing,
    onProblem: setProblem,
  });
  const { create: createWork, edit: editWork } = works;

  const newFolder = () => {
    if (!project) return;
    const path = freePath(project, "", t("New folder"), "");
    commit({ ...project, folders: [...project.folders, path] });
    setRenaming(path);
    void persist(store.createFolder(path));
  };

  const renameFolder = (path: string, name: string) => {
    if (!project) return;
    const wanted = freePath(project, parentOf(path), fileNameFor(name), "", path);
    if (wanted === path) return;
    let renamed = renameIn(project, path, wanted);
    commit(renamed);
    for (const page of Object.keys(project.pages)) {
      if (page.startsWith(`${path}/`)) {
        renamed = relink(
          renamed,
          project.pages,
          page,
          wanted + page.slice(path.length),
        );
      }
    }
    if (linked.current?.path.startsWith(`${path}/`)) {
      linked.current = {
        ...linked.current,
        path: wanted + linked.current.path.slice(path.length),
      };
    }
    if (active?.startsWith(`${path}/`)) {
      const moved = wanted + active.slice(path.length);
      setActive(moved);
      saveOpenPage(moved);
    }
    void persist(store.rename(path, wanted));
  };

  /** Gives a page the title typed in the sidebar, and its file the name that goes with it. */
  const renamePage = (path: string, title: string) => {
    const file = project?.pages[path];
    if (!project || file === undefined) return;
    const page = readPage(file);
    if (title.trim() === page.title.trim()) return;
    const next = writePage({ ...page, title: title.trim() });
    const titled = { ...project, pages: { ...project.pages, [path]: next } };
    void persist(store.writePage(path, next));
    const wanted = title.trim()
      ? freePath(titled, parentOf(path), fileNameFor(title), ".md", path)
      : path;
    let renamed = wanted === path ? titled : renameIn(titled, path, wanted);
    commit(renamed);
    if (wanted !== path) {
      void persist(store.rename(path, wanted));
      renamed = moveEntries(renamed, project, path, wanted);
    }
    relink(renamed, project.pages, path, wanted);
    if (path === active) linked.current = { path: wanted, title: title.trim() };
    if (path !== active) return;
    setOpened((n) => n + 1);
    if (wanted !== path) {
      setActive(wanted);
      saveOpenPage(wanted);
    }
  };

  /**
   * Moves a page before or after another page, or to the end of a
   * folder. Its folder's pages get their places in their `order`
   * properties; a page that changes folder moves its file.
   */
  const movePage = (path: string, target: string, place: DropPlace) => {
    // The sidebar calls this when a drag ends, so it reads the latest project.
    const project = fresh.current;
    if (!project || !(path in project.pages) || path === target) return;
    const folder = place === "into" ? target : parentOf(target);
    const siblings = rowsIn(buildTree(project), folder)
      .filter((node) => node.kind === "page" && node.path !== path)
      .map((node) => node.path);
    let next = project;
    let moved = path;
    if (parentOf(path) !== folder) {
      moved = freePath(project, folder, baseName(path).replace(/\.md$/i, ""), ".md");
      next = renameIn(project, path, moved);
      void persist(store.rename(path, moved));
      // Its images and links point where they did before.
      const page = readPage(next.pages[moved]);
      const markdown = rebaseLinks(page.markdown, parentOf(path), folder);
      if (markdown !== page.markdown) {
        const file = writePage({ ...page, markdown });
        next = { ...next, pages: { ...next.pages, [moved]: file } };
        void persist(store.writePage(moved, file));
      }
      next = relink(next, project.pages, path, moved);
      next = moveEntries(next, project, path, moved);
      if (linked.current?.path === path)
        linked.current = { ...linked.current, path: moved };
      if (folder) setFolderOpen(folder, true);
      if (active === path) {
        setActive(moved);
        saveOpenPage(moved);
      }
    }
    const at = place === "into" ? siblings.length : siblings.indexOf(target);
    siblings.splice(place === "after" ? at + 1 : at, 0, moved);
    const writes = orderPages(next, siblings);
    commit({ ...next, pages: { ...next.pages, ...Object.fromEntries(writes) } });
    for (const [file, text] of writes) void persist(store.writePage(file, text));
  };

  const renameProject =
    onRenameProject &&
    (async (name: string) => {
      syncFileName();
      await onRenameProject(name);
      if (fresh.current) commit({ ...fresh.current, name });
    });

  const remove = (node: TreeNode) => {
    if (!project) return;
    let next = removeFrom(project, node.path);
    if (node.database) {
      const folder = entriesFolder(node.path);
      if (
        next.folders.includes(folder) ||
        Object.keys(next.pages).some((p) => p.startsWith(`${folder}/`))
      ) {
        next = removeFrom(next, folder);
        void persist(store.remove(folder));
      }
    }
    commit(next);
    if (active && !(active in next.pages)) {
      setStartSlide(0);
      setActive(firstPage(buildTree(next)));
      setOpened((n) => n + 1);
    }
    void persist(store.remove(node.path));
  };

  const deck = useDeck(page, active, update, startSlide);
  const isDeck = deck !== null;
  const poster = page !== null && !isDeck && isPoster(page);

  // ---------- drafts from a paper ----------
  const [drafting, setDrafting] = useState(false);
  const draftPaper = page ? draftOf(page.properties) : null;
  const paperSource = draftPaper ? (project?.pages[draftPaper] ?? null) : null;
  const paperTitle = draftPaper
    ? (paperSource !== null ? readPage(paperSource).title.trim() : "") ||
      pageName(draftPaper)
    : null;
  const pageMarkdown = page?.markdown ?? "";
  const draftMissing = useMemo(
    () =>
      paperSource !== null && draftPaper
        ? numbersNotIn(pageMarkdown, readPage(paperSource).markdown)
        : [],
    [pageMarkdown, paperSource, draftPaper],
  );
  const pageProperties = page?.properties ?? "";
  const posterSources = useMemo(() => draftSources(pageProperties), [pageProperties]);
  const paperToDraft = useMemo(
    () => (drafting && page ? readPaper(page.markdown) : null),
    [drafting, page],
  );

  // ---------- databases ----------
  const database = useMemo(
    () => (page && !isDeck ? readDatabase(page.properties) : null),
    [page, isDeck],
  );
  const allPages = project?.pages;

  // The fields of the database the open page is an entry of.
  const entryFields = useMemo(() => {
    if (!active || !allPages || isDeck) return null;
    const home = databaseOf(allPages, active);
    const source = home ? allPages[home] : undefined;
    return source === undefined
      ? null
      : (readDatabase(readPage(source).properties)?.properties ?? null);
  }, [active, allPages, isDeck]);
  const entryProperties =
    page && entryFields ? splitEntryProperties(page.properties, entryFields) : null;

  /** Changes any page's file: the open one's, or an entry's. */
  const writeOther = (path: string, change: (source: string) => string) => {
    const latest = fresh.current;
    const source = latest?.pages[path];
    if (!latest || source === undefined) return;
    const file = change(source);
    if (file === source) return;
    commit({ ...latest, pages: { ...latest.pages, [path]: file } });
    void persist(store.writePage(path, file));
  };

  /** A database's settings as the project has them now. */
  const settingsOf = (path: string): DatabaseSettings | null => {
    const source = fresh.current?.pages[path];
    return source === undefined ? null : readDatabase(readPage(source).properties);
  };

  const setDatabase = (path: string, next: DatabaseSettings) =>
    writeOther(path, (source) => {
      const current = readPage(source);
      return writePage({
        ...current,
        properties: writeDatabase(current.properties, next),
      });
    });

  /** Adds entries to a database: one file each in its folder. Gives their paths. */
  const addEntries = (
    path: string,
    rows: Array<{
      title: string;
      values: Record<string, CellValue>;
      markdown?: string;
    }>,
    fields: Field[],
  ): string[] => {
    let latest = fresh.current;
    if (!latest) return [];
    const folder = entriesFolder(path);
    const added: Array<[string, string]> = [];
    for (const row of rows) {
      const at = freePath(
        latest,
        folder,
        fileNameFor(row.title || t("Untitled")),
        ".md",
      );
      const file = newEntry(row.title, fields, row.values, row.markdown);
      latest = { ...latest, pages: { ...latest.pages, [at]: file } };
      added.push([at, file]);
    }
    commit(latest);
    setFolderOpen(path, true);
    for (const [at, file] of added) void persist(store.writePage(at, file));
    return added.map(([at]) => at);
  };

  const importCsv = (path: string, text: string) => {
    const settings = settingsOf(path);
    if (!settings) return;
    const read = fromCsv(text, settings.properties);
    if (read.fields.length !== settings.properties.length)
      setDatabase(path, { ...settings, properties: read.fields });
    addEntries(path, read.rows, read.fields);
  };

  const exportCsv = (path: string, csv: string, viewName: string) => {
    const source = fresh.current?.pages[path];
    const name = source === undefined ? "" : readPage(source).title.trim();
    saveExport({
      name: fileNameFor(`${name || t("Database")} ${viewName}`),
      extension: "csv",
      bytes: new TextEncoder().encode(csv),
    }).catch((error: unknown) =>
      setProblem(error instanceof Error ? error.message : String(error)),
    );
  };

  /** Makes a database in a folder, from a template or a CSV file. Gives its path. */
  const createDatabase = (folder: string, start: DatabaseStart): string | null => {
    const latest = fresh.current;
    if (!latest) return null;
    const template =
      "template" in start
        ? DATABASE_TEMPLATES().find((other) => other.id === start.template)
        : undefined;
    const csv = "csv" in start ? fromCsv(start.csv, []) : null;
    const name =
      "csv" in start ? start.name || t("Database") : (template?.name ?? t("Database"));
    const settings: DatabaseSettings = csv
      ? { properties: csv.fields, views: [{ name: t("Table"), type: "table" }] }
      : startSettings("template" in start ? start.template : "empty");
    const path = freePath(latest, folder, fileNameFor(name), ".md");
    const file = writePage({
      title: name,
      properties: writeDatabase("", settings),
      markdown: template?.intro ? `${template.intro}\n` : "",
    });
    commit({ ...latest, pages: { ...latest.pages, [path]: file } });
    void persist(store.writePage(path, file));
    if (csv) addEntries(path, csv.rows, csv.fields);
    if (folder) setFolderOpen(folder, true);
    return path;
  };

  const [newDatabaseIn, setNewDatabaseIn] = useState<string | null>(null);

  const databaseActions = {
    writeOther,
    settingsOf,
    setDatabase,
    addEntries,
    importCsv,
    exportCsv,
    createDatabase,
    open,
    renamePage,
    remove: (path: string) => {
      const source = fresh.current?.pages[path];
      setDeleting({
        kind: "page",
        path,
        label: source === undefined ? path : readPage(source).title || t("Untitled"),
        children: [],
      });
    },
  };
  const latestDatabase = useRef(databaseActions);
  // The assistant's model, for Fill column: set with the assistant below.
  const latestModel = useRef<() => SendTurn | null>(() => null);
  useEffect(() => {
    latestDatabase.current = databaseActions;
  });
  const latestUpdate = useRef(update);
  useEffect(() => {
    latestUpdate.current = update;
  });
  /**
   * A presentation keeps its references on one slide: a citation on
   * another slide adds its work there, or to a new last slide.
   */
  const addElsewhere = useMemo(
    () =>
      isDeck
        ? (ref: Reference) =>
            latestUpdate.current((current) => {
              const added = addToFence(current.markdown, ref);
              if (added !== null) return { ...current, markdown: added };
              const slides = readDeck(current.markdown);
              const last = {
                ...emptySlide(),
                body: toBibliographyFence(writeBibliography([ref])),
              };
              return { ...current, markdown: writeDeck([...slides, last]) };
            })
        : undefined,
    [isDeck],
  );
  const title = page?.title.trim() ?? "";
  useEffect(() => {
    document.title = title ? `${title} · Cursive` : "Cursive";
  }, [title]);

  const pages = project?.pages;
  const files = project?.files;
  const pageList = useMemo(
    () => linkablePages({ name: "", folders: [], pages: pages ?? {} }),
    [pages],
  );
  const index = useMemo(() => linkIndex(pages ?? {}), [pages]);
  const linkedFrom = useMemo(
    () => (pages && active && !isDeck ? backlinks(pages, active) : []),
    [pages, active, isDeck],
  );
  // The map reads every page: it follows the typing a moment behind.
  const mapPages = useDeferredValue(mapOpen ? pages : undefined);
  const graph = useMemo(() => (mapPages ? projectGraph(mapPages) : null), [mapPages]);
  const pagesGraph = useMemo(
    () => (mapPages ? projectGraph(mapPages, { pagesOnly: true }) : null),
    [mapPages],
  );
  // The map of the project, with the files pages link to.
  const viewPages = useDeferredValue(mapView ? pages : undefined);
  const projectMap = useMemo(
    () => (viewPages ? projectGraph(viewPages, { files: files ?? [] }) : null),
    [viewPages, files],
  );
  const toggleMap = () =>
    setMapOpen((open) => {
      saveMapOpen(!open);
      return !open;
    });
  const fileSet = useMemo(() => new Set(files ?? []), [files]);
  const latestActions = useRef({ open, newPage, addFiles });
  useEffect(() => {
    latestActions.current = { open, newPage, addFiles };
  });
  const fileUrl = useMemo(
    () => (path: string) => store.fileUrl?.(path) ?? Promise.resolve(null),
    [store],
  );
  // What database blocks and the database page read and change.
  const databaseHost = useMemo<DatabaseHost>(() => {
    const now = pages ?? {};
    const actions = () => latestDatabase.current;
    const cache = new Map<string, ReturnType<DatabaseHost["read"]>>();
    let works: Array<{ key: string; label: string }> | undefined;
    const isOne = (path: string | null): path is string =>
      path !== null && now[path] !== undefined && isDatabase(now[path]);
    return {
      list: pageList.filter((item) => isOne(item.path)),
      find: (name) => {
        const path = index.resolve(name);
        return isOne(path) ? path : null;
      },
      nameFor: (path) => index.targetFor(path),
      read: (path) => {
        if (cache.has(path)) return cache.get(path) ?? null;
        const source = now[path];
        const settings =
          source === undefined ? null : readDatabase(readPage(source).properties);
        const data = settings
          ? {
              title: readPage(source).title.trim() || t("Untitled"),
              settings,
              entries: readEntries(now, path),
            }
          : null;
        cache.set(path, data);
        return data;
      },
      setSettings: (path, next) => actions().setDatabase(path, next),
      setValue: (entry, field, value) =>
        actions().writeOther(entry, (source) => setEntryValue(source, field, value)),
      rename: (entry, title) => actions().renamePage(entry, title),
      addEntry: (path, values) => {
        const settings = actions().settingsOf(path);
        if (!settings) return null;
        return (
          actions().addEntries(path, [{ title: "", values }], settings.properties)[0] ??
          null
        );
      },
      addEntries: (path, rows) => {
        const settings = actions().settingsOf(path);
        return settings ? actions().addEntries(path, rows, settings.properties) : [];
      },
      remove: (entry) => actions().remove(entry),
      open: (path) => actions().open(path),
      importCsv: (path, csv) => actions().importCsv(path, csv),
      exportCsv: (path, csv, view) => actions().exportCsv(path, csv, view),
      create: (start) =>
        actions().createDatabase(active ? parentOf(active) : "", start),
      citations: () => {
        works ??= citationsIn(now);
        return works;
      },
      fill: {
        app: "cursive",
        place,
        start: async (path, field, ask, entries) => {
          const all = fresh.current?.pages ?? {};
          const read = entries.flatMap((entry) => {
            const source = all[entry.path];
            return source === undefined ? [] : [{ entry, source }];
          });
          await startWork(
            fillTask(fieldName(field), { ...place, path }, field, ask, read),
            latestModel.current(),
          );
        },
      },
    };
  }, [pages, pageList, index, active, place]);

  const workspace = useMemo<Workspace>(
    () => ({
      pages: pageList,
      index,
      active,
      openPage: (path) => latestActions.current.open(path),
      createPage: (title) =>
        latestActions.current.newPage(
          active ? parentOf(active) : "",
          writePage({ title, properties: "", markdown: "" }),
          title,
        ),
      files: fileSet,
      filesVersion,
      fileUrl,
      openFile: (path) => {
        void store
          .openFile?.(path)
          .catch((error: unknown) =>
            setProblem(error instanceof Error ? error.message : String(error)),
          );
      },
      addFiles: (added) => latestActions.current.addFiles(added),
      canAddFiles: Boolean(store.writeFile),
      databases: databaseHost,
      diagrams: store.writeFile
        ? { create: createDiagram, edit: editDiagram, editing: drawnBy }
        : undefined,
      formula:
        FormulaCard && editPlot && store.writeFile
          ? { Card: FormulaCard, edit: editPlot, editing: drawnBy }
          : undefined,
      charts:
        makeChart && editChart && chartChanged && store.writeFile
          ? {
              create: async (start) => {
                const made = await makeChart(start);
                return (
                  made && {
                    path: made.path,
                    name: made.files.name,
                    sentence: made.files.sentence?.pieces,
                  }
                );
              },
              edit: async (path) => testedIn(await editChart(path)),
              editing: drawnBy,
              changed: async (path, tables) => {
                const change = await chartChanged(path, tables);
                return (
                  change && {
                    ...change,
                    update: async () => testedIn(await change.update()),
                  }
                );
              },
            }
          : undefined,
      molecules:
        makeMolecule && editMolecule && store.writeFile
          ? {
              create: async () => {
                const made = await makeMolecule();
                return made && { path: made.path, name: made.files.name };
              },
              edit: (path) => void editMolecule(path),
              editing: drawnBy,
            }
          : undefined,
      symbols: symbolHost,
      lessons: true,
      works: store.writeFile
        ? {
            create: createWork,
            opens: (path) => dialogFor(path) !== null,
            edit: editWork,
            editing: drawnBy,
          }
        : undefined,
      openWork: onOpenWork,
      sites,
      writing,
    }),
    [
      pageList,
      index,
      active,
      fileSet,
      filesVersion,
      fileUrl,
      store,
      databaseHost,
      createDiagram,
      editDiagram,
      FormulaCard,
      editPlot,
      makeChart,
      editChart,
      chartChanged,
      makeMolecule,
      editMolecule,
      createWork,
      editWork,
      drawnBy,
      onOpenWork,
      sites,
      writing,
    ],
  );

  // ---------- the assistant ----------
  /** Changes a page's Markdown, also the one open now, as a change from elsewhere would. */
  const changePage = (path: string, change: (markdown: string) => string) => {
    const latest = fresh.current;
    const source = latest?.pages[path];
    if (!latest || source === undefined) throw new Error(t("The page is gone."));
    const page = readPage(source);
    const markdown = change(page.markdown);
    const file = writePage({ ...page, markdown });
    if (file === source) return;
    commit({ ...latest, pages: { ...latest.pages, [path]: file } });
    void persist(store.writePage(path, file));
    if (path !== active) return;
    if (mode === "visual" && pageEditor.current && !isDeck)
      mergeMarkdown(pageEditor.current, markdown);
    setRemote((n) => n + 1);
  };

  /** Cites a paper in the open page: after the selection the question was about, or at the caret. */
  const citePaper = async (paper: FoundPaper, selection: Selection | null) => {
    const editor = pageEditor.current;
    if (mode !== "visual" || isDeck || !editor || editor.isDestroyed)
      throw new Error(t("Open the page in Visual to cite in it."));
    const refs = pageReferences(page?.markdown ?? "");
    const details = await paperDetails(paper);
    const doi = details.doi.toLowerCase();
    const ref =
      (doi && refs.find((other) => other.doi.toLowerCase() === doi)) ||
      foundWork(
        details,
        refs.map((other) => other.key),
      );
    const size = editor.state.doc.content.size;
    let at = Math.min(
      selection && selection.path === active ? selection.to : editor.state.selection.to,
      size - 1,
    );
    const doc = editor.state.doc;
    // Before the full stop that ends the claim, as citations go.
    if (at > 1 && /[.,;:!?]/.test(doc.textBetween(at - 1, at))) at -= 1;
    const before = at > 1 ? doc.textBetween(at - 1, at) : " ";
    editor
      .chain()
      .insertContentAt(at, [
        ...(/\s/.test(before) ? [] : [{ type: "text", text: " " }]),
        { type: "citation", attrs: { items: [{ key: ref.key, locator: "" }] } },
      ])
      .run();
    addReference(editor, ref);
  };

  const host: ChatHost = {
    pages: () => fresh.current?.pages ?? {},
    searchPapers: (q) => {
      const search = paperSearch();
      if (!search)
        throw new Error(t("Sign in to your Scholarkit account to find papers."));
      return search.search(q);
    },
    lookUp: (kind, id) => lookUp({ kind, id }, []),
    send: answers,
    ours: () => ours,
    openPage: () =>
      active && page
        ? { path: active, title: page.title.trim() || t("Untitled") }
        : null,
    applyEdit: async (card) =>
      changePage(card.path, (markdown) =>
        markdown === card.before ? card.after : replaceIn(markdown, card.replacements),
      ),
    fixReference: async (card) =>
      changePage(card.path, (markdown) => {
        const fixed = addToFence(markdown, card.fixed);
        if (fixed === null) throw new Error(t("This page has no reference list."));
        return fixed;
      }),
    cite: citePaper,
    usage: assistant?.usage,
    memory: () => assistant?.memory ?? null,
  };
  /** The model for work in the background: the person's own, or null for ours. */
  const workModel = (): SendTurn | null => {
    const send = answers();
    if (!send) throw new Error(t("Set up the assistant in Settings to ask."));
    return ours ? null : send;
  };
  // The tools reach the project as it is now.
  useEffect(() => {
    chat.setHost(host);
    latestModel.current = workModel;
  });

  /** The selection in the open page, with where the Ask menu goes; null without one. */
  const readSelection: ReadSelection = () => {
    const editor = pageEditor.current;
    if (!active || mode !== "visual" || isDeck || !editor || editor.isDestroyed)
      return null;
    const { from, to, empty } = editor.state.selection;
    if (empty) return null;
    const text = editor.state.doc.textBetween(from, to, "\n").trim();
    if (text.length < 2) return null;
    const end = editor.view.coordsAtPos(to);
    return {
      selection: { path: active, text, from, to },
      anchor: { left: end.left, top: end.bottom + 8 },
    };
  };
  const askAbout = () => {
    const selected = readSelection();
    if (selected) chat.openMenu(selected.selection, selected.anchor);
  };

  const docked = assistantSettings.layout === "docked";
  // Argument maps in pages; Check asks the assistant, when one is set up.
  const canAssist = ours ? Boolean(assistant?.turn) : ownReady(assistantSettings);
  const pageWorkspace = useMemo<Workspace>(
    () => ({
      ...workspace,
      arguments: {
        check: canAssist
          ? (argdown) => void chat.checkArgument(argdown, docked)
          : undefined,
      },
    }),
    [workspace, canAssist, chat, docked],
  );
  const assistantProps: AssistantProps = {
    chat,
    openPage: active && page ? { path: active, title: page.title.trim() } : null,
    source: answering,
    onOpenQuote: (card) => {
      if (card.path !== active) open(card.path);
      requestAnimationFrame(() => openFind(card.quote));
    },
    onSettings: () => setSettings("assistant"),
    onLayout: (layout) => saveAssistant({ ...assistantSettings, layout }),
  };
  // ---------- the citation check ----------
  const [checking, setChecking] = useState(false);
  const [checkScope, setCheckScope] = useState<"page" | "project">("page");
  const canCheck = useMemo(
    () =>
      Boolean(
        page &&
        active &&
        (citedKeys(page.markdown).size || testsOnPage(active, page.markdown).length),
      ),
    [page, active],
  );
  // Paraphrases get their verdict from the assistant's model, where one is set up.
  const citationModel = useMemo<CitationModel>(() => {
    const info = sourceInfo(
      assistantSettings,
      signedIn,
      chatState.usage,
      ownReady(assistantSettings),
      assistant?.ai,
    );
    if (info.plus) return { state: "plus", onPlans: assistant?.onPlans };
    const send = ours
      ? (assistant?.turn ?? null)
      : ownReady(assistantSettings)
        ? ownTurn(assistantSettings)
        : null;
    if (!send) return { state: "setup", onSettings: () => setSettings("assistant") };
    if (info.blocked) return { state: "blocked", why: info.blocked };
    return {
      state: "ready",
      ours,
      provider: ours ? OUR_MODEL : providerLabel(assistantSettings, signedIn),
      local: !ours && isLocalUrl(assistantSettings.baseUrl),
      own: ours ? null : send,
      suggest: suggestWith(send),
    };
  }, [assistantSettings, signedIn, chatState.usage, assistant, ours]);
  const toggleChecking = () => {
    // The month's use says whether paraphrases can be checked on our model.
    if (!checking) {
      chat.hide();
      if (ours) void chat.refreshUsage();
    }
    setChecking((on) => !on);
  };
  const checkDock = checking && Boolean(page) && !mapView;
  const checkKey = activation?.project ?? `${store.place}:${project?.name ?? ""}`;
  const references = useReferenceMarks(checkKey, pages, active, page);
  const [checkMarks, setCheckMarks] = useState<CitationMark[]>([]);
  // What the check found about a sentence comes before what is known about the work it cites.
  const marks = useMemo(
    () => [...checkMarks, ...references.marks],
    [checkMarks, references.marks],
  );
  useDrawnMarks(pageEditor, active, mode === "visual" && !isDeck, marks);
  // The assistant's panel and the check share the dock: opening one closes the other.
  const assistantShown = docked && chatState.dockShown;
  const [assistantWasShown, setAssistantWasShown] = useState(assistantShown);
  if (assistantShown !== assistantWasShown) {
    setAssistantWasShown(assistantShown);
    if (assistantShown) setChecking(false);
  }

  /** Asks the model for a talk or poster from the open page, and opens it as a new page next to it. */
  const startDraft = async (options: DraftOptions) => {
    const own = workModel();
    if (!active || !page || !project) return;
    // The paper's file takes its title's name first, as it would when the new page opens.
    syncFileName();
    const paperPath = page.title.trim()
      ? freePath(project, parentOf(active), fileNameFor(page.title), ".md", active)
      : active;
    await startWork(
      draftTask(place, paperPath, page, readPaper(page.markdown), options),
      own,
    );
  };

  /** Opens what the background has ready for this project. */
  const openTask = async (task: TaskInfo): Promise<boolean> => {
    if (!samePlace(task.place, place)) return false;
    const { path } = task.place;
    const there = path !== undefined && fresh.current?.pages[path] !== undefined;
    switch (task.kind) {
      case "draft-talk":
      case "draft-poster": {
        const { paperPath, file } = draftOfTask(await taskResult(task.id));
        newPage(parentOf(paperPath), file, readPage(file).title);
        setMapView(false);
        await dismissTask(task.id);
        return true;
      }
      case "fill":
        if (!path || !there) throw new Error(t("The page is gone."));
        open(path);
        return true;
      case "citations":
        // The panel reads the verdicts, also of a page that is gone.
        if (path && there) open(path);
        else if (!active) open(Object.keys(fresh.current?.pages ?? {})[0] ?? "");
        setMapView(false);
        setCheckScope(path && there ? "page" : "project");
        chat.hide();
        setChecking(true);
        return true;
      default:
        return false;
    }
  };
  /** The draft as the author keeps it: without the marks of where it came from. */
  const keepTheDraft = () =>
    update((current) => readPage(keepDraft(writePage(current))));
  /** Takes the draft away, and goes back to its paper. */
  const undoDraft = () => {
    if (!active) return;
    const back = draftPaper && paperSource !== null ? draftPaper : null;
    remove({ kind: "page", path: active, label: "", children: [] });
    if (back) open(back);
  };

  const askButton = (
    <AskAssistantButton chat={chat} docked={docked} readSelection={readSelection} />
  );

  if (!project) {
    return (
      <AppLoading
        mark={<Mark className="size-[22px]" />}
        failed={Boolean(problem)}
        status={
          problem
            ? t("This project can't be opened: {problem}", { problem })
            : t("Opening your project…")
        }
      >
        {problem && onSwitchProject && (
          <button
            type="button"
            onClick={onSwitchProject}
            className="h-8 rounded-md border bg-background px-3 text-[13px] font-medium hover:bg-muted"
          >
            {switchLabel}
          </button>
        )}
      </AppLoading>
    );
  }

  const shell = (
    <div
      className={cn(
        "app",
        navOpen && "nav-open",
        ((docked && chatState.dockShown) || checkDock) && "has-dock",
      )}
      style={{ "--sidebar-width": `${sidebarWidth}px` } as React.CSSProperties}
    >
      <Sidebar
        projectName={project.name}
        onRenameProject={renameProject}
        decks={decks}
        slide={deck?.index}
        onOpenSlide={(path, index) => {
          if (path === active) deck?.select(index);
          open(path, index);
        }}
        onNewSlide={deck?.add}
        onDeleteSlide={deck?.remove}
        onMoveSlide={deck?.move}
        onNewPresentation={(folder) => newPage(folder, NEW_PRESENTATION)}
        onNewPoster={(folder) => newPage(folder, NEW_POSTER)}
        posters={posters}
        onNewDatabase={(folder) => setNewDatabaseIn(folder)}
        onMovePage={movePage}
        width={sidebarWidth}
        onResize={(width) => {
          setSidebarWidth(width);
          saveSidebarWidth(width);
        }}
        tree={tree}
        active={active}
        closed={closed}
        renaming={renaming}
        onOpen={open}
        onToggle={(path) => setFolderOpen(path, closed.has(path))}
        onNewPage={newPage}
        onNewFolder={newFolder}
        onRename={setRenaming}
        onRenamed={(node, name) =>
          node.kind === "folder"
            ? renameFolder(node.path, name)
            : renamePage(node.path, name)
        }
        onDelete={setDeleting}
        onSwitchProject={onSwitchProject}
        switchLabel={switchLabel}
        switcher={switcher}
        onSearch={() => setSearching("")}
        mapView={mapView}
        onMap={() => {
          setNavOpen(false);
          setMapView((on) => !on);
        }}
        onSettings={() => {
          setNavOpen(false);
          setSettings("general");
        }}
      />
      <div className="scrim" onClick={() => setNavOpen(false)} />

      <main className="relative flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[10px] bg-card shadow-[0_1px_2px_oklch(14.5%_0.008_326/5%),0_0_0_1px_var(--border)]">
        <header
          className="flex h-11 flex-none items-center gap-2 px-3 text-xs"
          onPointerDown={dragWindow}
        >
          <button
            type="button"
            className="menu-button"
            aria-label={t("Show the sidebar")}
            onClick={() => setNavOpen(true)}
          >
            <PanelLeft className="size-4" aria-hidden />
          </button>
          <nav
            aria-label={t("Breadcrumb")}
            className="flex min-w-0 flex-1 items-center gap-1.5"
          >
            {mapView ? (
              <>
                <Waypoints
                  className="size-3.5 flex-none text-muted-foreground"
                  aria-hidden
                />
                <span className="font-medium">{t("Map")}</span>
                <span className="truncate text-muted-foreground">· {project.name}</span>
              </>
            ) : (
              active &&
              ancestorsOf(active).map((folder) => (
                <span key={folder} className="crumb-folder contents">
                  <span className="truncate text-muted-foreground">
                    {baseName(folder)}
                  </span>
                  <span className="text-muted-foreground/60">/</span>
                </span>
              ))
            )}
            {!mapView && (
              <span className="truncate">{page ? title || t("Untitled") : ""}</span>
            )}
          </nav>
          {page && !mapView && (
            <div
              role="group"
              aria-label={t("Editor mode")}
              className="inline-flex flex-none gap-0.5 rounded-[7px] bg-muted p-0.5"
            >
              {MODES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={mode === item.id}
                  title={`${item.hint} (${shortcut("Mod+/")})`}
                  onClick={() => switchMode(item.id)}
                  className={cn(
                    "h-6 rounded-[5px] px-2.5 text-xs font-medium",
                    mode === item.id
                      ? "bg-card text-foreground shadow-[0_1px_2px_oklch(0_0_0/8%),0_0_0_1px_var(--border)]"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
          {deck && !mapView && (
            <button
              type="button"
              onClick={() => deck.present(true)}
              className="inline-flex h-7 flex-none items-center gap-1.5 rounded-md border border-primary-edge bg-primary-fill px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary-fill/85"
            >
              <Play className="size-3.5" aria-hidden />
              <span className="present-label">{t("Present")}</span>
            </button>
          )}
          {page && !mapView && (
            <div className="flex flex-none items-center gap-0.5">
              {!deck && (
                <HeaderIcon
                  label={t("Map of this page")}
                  on={mapOpen}
                  onClick={toggleMap}
                >
                  <Waypoints className="size-4" aria-hidden />
                </HeaderIcon>
              )}
              {!deck && !poster && !database && (canCheck || checking) && (
                <HeaderIcon
                  label={t("Check this page's citations and references")}
                  on={checking}
                  onClick={toggleChecking}
                >
                  <BookOpenCheck className="size-4" aria-hidden />
                  {references.marks.length > 0 && !checking && (
                    <span className="check-alert" aria-hidden />
                  )}
                </HeaderIcon>
              )}
              {store.history && (
                <HeaderIcon label={t("History")} onClick={() => setShowHistory(true)}>
                  <History className="size-4" aria-hidden />
                </HeaderIcon>
              )}
            </div>
          )}
          <ShareMenu
            onShare={onShare}
            onPublish={onPublish}
            onExport={page && !mapView ? () => setExporting(true) : undefined}
            onDraft={
              page && !deck && !poster && !database && !mapView
                ? () => {
                    setDrafting(true);
                    void chat.refreshUsage();
                  }
                : undefined
            }
          />
          <Faces
            people={people}
            here={active}
            nameOf={pageName}
            onOpen={(person) => person.where && open(person.where)}
          />
          {typeof actions === "function" ? (
            actions(askButton)
          ) : (
            <>
              {askButton}
              {actions}
            </>
          )}
        </header>

        {finding && page && !mapView && (
          <FindBar
            text={finding.text}
            replacing={finding.replace}
            onClose={() => setFinding(null)}
          />
        )}
        {mapView && projectMap && pages && (
          <ProjectMap
            key={project.name}
            project={project.name}
            graph={projectMap}
            pages={pages}
            onOpen={open}
            onOpenFile={store.openFile ? workspace.openFile : undefined}
          />
        )}
        {page && draftPaper && !mapView && (deck || poster) && (
          <DraftBanner
            kind={deck ? "talk" : "poster"}
            count={deck?.slides.length ?? 0}
            paper={paperTitle}
            missing={draftMissing}
            onOpenPaper={paperSource !== null ? () => open(draftPaper) : null}
            onUndo={undoDraft}
            onKeep={keepTheDraft}
          />
        )}
        <div className={cn("flex min-h-0 flex-1", mapView && "hidden")}>
          <div
            className="min-h-0 min-w-0 flex-1 overflow-y-auto"
            id="page-scroll"
            // A click under the last block puts the caret on the last line.
            onMouseDown={(event) => {
              const target = event.target as HTMLElement;
              if (event.button !== 0 || mode !== "visual" || deck || poster) return;
              if (target !== event.currentTarget && !target.classList.contains("page"))
                return;
              const doc = event.currentTarget.querySelector(".doc");
              if (!doc || event.clientY < doc.getBoundingClientRect().bottom) return;
              event.preventDefault();
              focusEditorEnd.current?.();
            }}
          >
            {!page ? (
              <div className="grid h-full place-items-center">
                <div className="text-center">
                  <p className="text-sm text-muted-foreground">
                    {t("This project is empty.")}
                  </p>
                  <button
                    type="button"
                    onClick={() => newPage("")}
                    className="mt-3 h-8 rounded-md border border-primary-edge bg-primary-fill px-3 text-[13px] font-medium text-primary-foreground hover:bg-primary-fill/85"
                  >
                    {t("Add note")}
                  </button>
                </div>
              </div>
            ) : deck && mode === "visual" ? (
              <SlideStage
                deck={deck}
                opened={opened}
                draftOf={draftPaper ? paperTitle : null}
              />
            ) : poster && mode === "visual" ? (
              <PosterStage
                page={page}
                opened={opened}
                update={update}
                onTitleDone={() => void syncFileName()}
                path={active ?? ""}
                site={posterSite}
                draft={
                  draftPaper && paperTitle
                    ? { paper: paperTitle, sources: posterSources }
                    : null
                }
              />
            ) : mode === "visual" ? (
              <>
                <article
                  className={cn("page", database && "database-page")}
                  key={opened}
                >
                  <input
                    ref={titleInput}
                    className="page-title"
                    value={page.title}
                    placeholder={t("Untitled")}
                    aria-label={t("Page title")}
                    onChange={(event) => {
                      const title = event.target.value;
                      update((current) => ({ ...current, title }));
                    }}
                    onBlur={() => void syncFileName()}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === "ArrowDown") {
                        event.preventDefault();
                        focusEditor.current?.();
                      }
                    }}
                  />
                  {entryFields && entryProperties && (
                    <EntryProperties
                      fields={entryFields}
                      properties={entryProperties.own}
                      words={words}
                      onSetValue={(field, value) =>
                        update((current) => ({
                          ...current,
                          properties: setValue(current.properties, field, value),
                        }))
                      }
                    />
                  )}
                  <PageProperties
                    raw={entryProperties ? entryProperties.rest : page.properties}
                    onChange={(properties) =>
                      update((current) => ({
                        ...current,
                        properties: entryFields
                          ? joinEntryProperties(
                              splitEntryProperties(current.properties, entryFields).own,
                              properties,
                            )
                          : properties,
                      }))
                    }
                  />
                  <Editor
                    markdown={page.markdown}
                    onChange={(change: EditorChange) => {
                      typed();
                      update((current) => ({ ...current, markdown: change.markdown }));
                    }}
                    focusRef={focusEditor}
                    focusEndRef={focusEditorEnd}
                    editorRef={pageEditor}
                    remote={remote}
                    others={others}
                    onSelection={presence ? shareSelection : undefined}
                    onAsk={askAbout}
                  />
                  <Backlinks links={linkedFrom} />
                </article>
                {database && active && (
                  <ConnectedDatabaseView key={active} path={active} />
                )}
              </>
            ) : (
              <MarkdownEditor
                key={opened}
                source={source ?? ""}
                onChange={(file) => {
                  typed();
                  update(readPage(file));
                }}
                remote={remote}
                others={sourceOthers}
                onSelection={presence ? shareSourceSelection : undefined}
              />
            )}
          </div>
          {mapOpen && page && !deck && active && graph && pagesGraph && (
            <PageMap
              graph={graph}
              pagesOnly={pagesGraph}
              path={active}
              onOpen={open}
              onClose={toggleMap}
            />
          )}
        </div>

        <footer className="flex h-7 flex-none items-center gap-3.5 border-t px-3.5 text-2xs whitespace-nowrap text-muted-foreground tabular-nums">
          <span
            className={cn(
              "inline-flex min-w-0 items-center gap-1.5 transition-opacity duration-500",
              savedFaded && "opacity-0",
            )}
            role="status"
          >
            <span
              aria-hidden
              className={`size-1.5 flex-none rounded-full ${problem || status?.warn || live?.tone === "warn" ? "bg-warning" : "bg-success"}`}
            />
            <span className="truncate">{statusText}</span>
          </span>
          {/* The file's path helps where the project is a folder on this computer. */}
          {active && !mapView && store.place === "disk" && (
            <span className="path truncate font-mono">{active}</span>
          )}
          <span className="flex-1" />
          {deck && !mapView && (
            <span>
              {t("Slide {number} of {total}", {
                number: deck.index + 1,
                total: deck.slides.length,
              })}
            </span>
          )}
          {page && !deck && !mapView && (
            <span>
              {tn(words, "{count} word", "{count} words", {
                count: formatNumber(words),
              })}
            </span>
          )}
        </footer>
        {!docked && <AssistantFloatingLayer {...assistantProps} />}
      </main>
      {checkDock ? (
        <CitationCheckDock
          projectKey={checkKey}
          pages={project.pages}
          active={active}
          page={page}
          editor={pageEditor}
          visual={mode === "visual" && !isDeck}
          model={citationModel}
          usage={assistantProps.source.usage}
          onUsed={() => void chat.refreshUsage()}
          onOpenPage={(path) => open(path)}
          onChangePage={changePage}
          works={references.works}
          notices={references.notices}
          background={{ place, name: project.name }}
          scope={checkScope}
          onScope={setCheckScope}
          onMarks={setCheckMarks}
          onClose={() => setChecking(false)}
        />
      ) : (
        docked && <AssistantDock {...assistantProps} papers={signedIn} />
      )}
      <AssistantMenuLayer
        chat={chat}
        docked={docked}
        papers={signedIn}
        lookUp={signedIn}
        onAsked={() => {
          const editor = pageEditor.current;
          if (editor && !editor.isDestroyed)
            editor.commands.setTextSelection(editor.state.selection.to);
        }}
        onDraw={
          store.writeFile
            ? (text) => {
                const editor = pageEditor.current;
                if (editor && !editor.isDestroyed)
                  void newDiagram(editor, workspace, text);
              }
            : undefined
        }
      />

      {deck?.presenting && <Presenter deck={deck} />}
      {drafting && page && paperToDraft && (
        <DraftDialog
          title={page.title.trim() || pageName(active ?? "")}
          paper={paperToDraft}
          source={assistantProps.source}
          onDraft={startDraft}
          onSettings={() => {
            setDrafting(false);
            setSettings("assistant");
          }}
          onClose={() => setDrafting(false)}
        />
      )}
      {exporting && (
        <ExportDialog
          project={project}
          active={active}
          presentation={deck !== null}
          posterSite={posterSite}
          onClose={() => setExporting(false)}
        />
      )}
      {newDatabaseIn !== null && (
        <Dialog
          title={t("New database")}
          className="db-new-dialog"
          onClose={() => setNewDatabaseIn(null)}
        >
          <NewDatabasePanel
            onPick={(start) => {
              const path = createDatabase(newDatabaseIn, start);
              setNewDatabaseIn(null);
              if (path) open(path);
            }}
          />
        </Dialog>
      )}
      {deleting && (
        <ConfirmDialog
          title={t("Delete “{label}”?", { label: deleting.label })}
          body={deleteQuestion(deleting, store.place)}
          confirmLabel={t("Delete")}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            remove(deleting);
            setDeleting(null);
          }}
        />
      )}
      {settings !== null && (
        <SettingsDialog
          accountCard={accountSettings}
          sync={sync}
          account={signedIn}
          memory={assistant?.memory}
          projectName={project.name}
          writing={writing}
          onPlans={assistant?.onPlans}
          section={settings}
          theme={theme}
          onClose={() => setSettings(null)}
        />
      )}
      {showHistory && active && source !== null && store.history && (
        <HistoryDialog
          title={page?.title.trim() || t("Untitled")}
          path={active}
          source={source}
          history={store.history}
          hourly={store.place === "account"}
          onRestore={restoreSnapshot}
          onClose={() => setShowHistory(false)}
        />
      )}
      {diagramEditor.dialog}
      {formula?.dialog}
      {chart?.dialog}
      {molecule?.dialog}
      {works.dialog}
      <TaskTray app="cursive" onOpen={openTask} openPage={openPage} />
      {searching !== null && (
        <SearchDialog
          engine={searchEngine}
          version={searchVersion}
          initial={searching}
          label={t("Search the project")}
          placeholder={t("Pilot study")}
          hint={t("Search the titles and text of every page. Words in any order.")}
          none={(query) => t("No pages match “{query}”", { query })}
          onClose={() => setSearching(null)}
          onOpen={(group, _hit, query) => {
            setSearching(null);
            if (group.item !== active) open(group.item);
            // The page opens first, then the find bar marks the query in it.
            requestAnimationFrame(() => openFind(query));
          }}
        />
      )}
    </div>
  );

  return (
    <WorkspaceProvider value={pageWorkspace}>
      <ReferencesProvider
        markdown={page?.markdown ?? ""}
        style={page ? styleOfProperties(page.properties).id : undefined}
        setStyle={setStyle}
        page={active}
        live
        addElsewhere={addElsewhere}
      >
        <PaperMarksProvider value={references.papers}>{shell}</PaperMarksProvider>
      </ReferencesProvider>
    </WorkspaceProvider>
  );
}
