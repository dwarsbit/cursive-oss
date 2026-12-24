import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock,
  CloudOff,
  Database,
  FileText,
  Files,
  Folder,
  LayoutPanelTop,
  Plus,
  Presentation,
  Search,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import {
  HeaderButton,
  PhoneHeader,
  PhoneSkeleton,
  SharedActions,
  Sheet,
  Stack,
  TabBar,
  TabViews,
  type SharedProject,
  type StackScreen,
  type Tab,
} from "@scholarkit/mobile";
import type { AccountServer } from "@scholarkit/editor/lib/account";
import { AppLoading } from "@scholarkit/editor/components/AppShell";
import { cn } from "@scholarkit/editor/lib/cn";
import { t } from "@scholarkit/i18n";
import { buildTree, type ProjectStore, type TreeNode } from "@/lib/project";
import {
  kindLabel,
  noteLastPage,
  noteRecent,
  pageKind,
  pagesIn,
  recentLine,
  recentPages,
  searchPages,
  titleOf,
  type PageKind,
} from "@/lib/phone";
import type { ProjectPresence } from "@/lib/presence";
import { useProject } from "@/lib/use-project";
import { Mark } from "../Mark";
import { PhoneAsk, usePhoneChat, type PhoneAssistant } from "./PhoneAsk";
import { PhonePage } from "./PhonePage";
import { PhoneSettings } from "./PhoneSettings";
import { QuickNote } from "./QuickNote";

/** The phone's tabs: the project's pages, the ones opened last, and the assistant. */
export type PhoneTab = "pages" | "recent" | "ask";

/** Where the folders that are closed are kept, per project. */
const closedKey = (id: string) => `cursive.phone.closed.${id}`;

function readClosed(id: string): Set<string> {
  try {
    const kept = JSON.parse(localStorage.getItem(closedKey(id)) ?? "[]") as unknown;
    return new Set(
      Array.isArray(kept) ? kept.filter((p) => typeof p === "string") : [],
    );
  } catch {
    return new Set();
  }
}

/**
 * Cursive on the phone (mock 7): the project at the top, which opens a sheet to switch projects;
 * the tab's title, a search of the pages, the pages opened last and the page tree; the tabs at
 * the foot. A page opens full screen (mock 8).
 */
export function PhoneProject({
  id,
  store,
  name,
  readOnly,
  offline,
  saved,
  account,
  presence,
  onProjects,
  openInBrowser,
  assistant,
  settings,
  version,
  noteWanted = false,
  onNoteTaken,
  shared,
  server,
  page,
}: {
  /** The project's id in the account. */
  id: string;
  store: ProjectStore;
  /** The project's name. */
  name: string;
  /** Read only: shared to read, or not changeable from this account. */
  readOnly?: boolean;
  /** Shows that changes wait on the phone. */
  offline?: boolean;
  /** Whether everything typed has reached the server. */
  saved: boolean;
  /** The avatar, which opens the account menu. */
  account?: ReactNode;
  /** Who else is in the project, and where. */
  presence?: ProjectPresence;
  /** To the list of projects. */
  onProjects: () => void;
  /** Opens a page in the browser, where what the phone doesn't edit can be. */
  openInBrowser?: (path: string) => void;
  /** The assistant on our model, for Ask: there with an account. */
  assistant?: PhoneAssistant;
  /** The account card and the plan's rows, for Settings. */
  settings?: ReactNode;
  /** Who shared the project, with leaving and reporting it; absent for your own. */
  shared?: SharedProject | null;
  /** Takes a report of an assistant's answer. */
  server?: Pick<AccountServer, "report">;
  /** The app's version, for Settings. */
  version?: string;
  /** Opens at this page: the one to go on with, from the list of projects. */
  page?: string;
  /** The app icon's Quick note was tapped: the note opens, over a page that was open. */
  noteWanted?: boolean;
  /** The note asked for by the shortcut was saved or closed. */
  onNoteTaken?: () => void;
}) {
  const { project, problem, write, current, remote, addFiles } = useProject(store);
  const chat = usePhoneChat({ assistant, current, write });
  const fileUrl = useMemo(
    () => (path: string) => store.fileUrl?.(path) ?? Promise.resolve(null),
    [store],
  );
  const [tab, setTab] = useState<PhoneTab>("pages");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(page ?? null);
  const [picking, setPicking] = useState(false);
  const [setting, setSetting] = useState(false);
  const [noting, setNoting] = useState(false);
  // The shortcut opens the note over the pages, from wherever the app was.
  const shortcut = noteWanted && !readOnly;
  const showNote = noting || shortcut;
  const closeNote = () => {
    setNoting(false);
    if (noteWanted) onNoteTaken?.();
  };
  const [closed, setClosed] = useState(() => readClosed(id));
  // Counts the pages opened, so Recent reads again.
  const [opened, setOpened] = useState(0);

  const pages = project?.pages;
  const tree = useMemo(() => (project ? buildTree(project) : []), [project]);
  const kinds = useMemo(() => {
    const found = new Map<string, PageKind>();
    for (const [path, source] of Object.entries(pages ?? {}))
      found.set(path, pageKind(source));
    return found;
  }, [pages]);
  const found = useMemo(
    () => (project && query.trim() ? searchPages(project, query) : null),
    [project, query],
  );
  const recent = useMemo(
    () => (pages ? recentPages(id, pages) : []),
    // Read again after a page was opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, pages, opened],
  );

  // The page shared with the others: the one open, or none.
  useEffect(() => {
    presence?.share({ page: open, view: "visual", anchor: null, head: null });
  }, [presence, open]);

  // The page last open here, with its title as it is now: the list of projects goes on with it.
  const openTitle =
    open && pages?.[open] !== undefined ? titleOf(open, pages[open]) : null;
  useEffect(() => {
    if (open && openTitle !== null) noteLastPage(id, open, openTitle);
  }, [id, open, openTitle]);

  const show = (path: string) => {
    noteRecent(id, path);
    setOpened((n) => n + 1);
    setOpen(path);
  };
  const toggle = (path: string) =>
    setClosed((before) => {
      const next = new Set(before);
      if (!next.delete(path)) next.add(path);
      try {
        localStorage.setItem(closedKey(id), JSON.stringify([...next]));
      } catch {
        // Open again next time.
      }
      return next;
    });

  const tabs: Tab<PhoneTab>[] = [
    { id: "pages", label: t("Pages"), icon: <FileText /> },
    { id: "recent", label: t("Recent"), icon: <Clock /> },
    { id: "ask", label: t("Ask"), icon: <Sparkles /> },
  ];

  if (!project && problem) {
    return (
      <AppLoading
        mark={<Mark className="size-[22px]" />}
        name={name}
        status={problem}
        failed
      >
        <button type="button" className="phone-link" onClick={onProjects}>
          {t("Your projects")}
        </button>
      </AppLoading>
    );
  }
  // On its way: the screen's shape, with rows that fill in.
  if (!project) {
    return (
      <PhoneSkeleton
        icon={<Mark />}
        place={name}
        title={t("Pages")}
        status={t("Opening {name}…", { name })}
        foot={
          <TabBar tabs={tabs} active="pages" onSelect={setTab} label={t("Views")} />
        }
      >
        <button type="button" className="phone-link" onClick={onProjects}>
          {t("Your projects")}
        </button>
      </PhoneSkeleton>
    );
  }
  const others = new Set(
    (presence?.peers ?? [])
      .filter((peer) => peer.user.id !== presence?.me)
      .map((peer) => peer.page),
  );

  const shell = (
    <div className="phone-shell">
      <div className="phone-top">
        <PhoneHeader
          icon={<Mark />}
          place={name}
          pickLabel={t("Switch project")}
          onPick={() => setPicking(true)}
        >
          {!readOnly && (
            <HeaderButton label={t("Quick note")} onClick={() => setNoting(true)}>
              <Plus aria-hidden />
            </HeaderButton>
          )}
          {account}
        </PhoneHeader>
        <h1 className="phone-title">
          {tab === "recent" ? t("Recent") : tab === "ask" ? t("Ask") : t("Pages")}
        </h1>
        {tab === "ask" && (
          <p className="cursive-phone-subtitle">{t("About this project's pages")}</p>
        )}
        {offline && (
          <p role="status" className="phone-banner">
            <CloudOff aria-hidden />
            <span>
              <b>{t("You're offline.")}</b>{" "}
              {t("Your changes stay on this phone and sync when you're back online.")}
            </span>
          </p>
        )}
        {tab === "pages" && (
          <label className="cursive-phone-search">
            <Search aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("Search pages")}
              aria-label={t("Search pages")}
              enterKeyHint="search"
            />
            {query && (
              <button
                type="button"
                className="cursive-phone-clear"
                aria-label={t("Clear search")}
                onClick={() => setQuery("")}
              >
                <X aria-hidden />
              </button>
            )}
          </label>
        )}
      </div>
      <div className="phone-view phone-appear">
        <TabViews
          active={tab}
          views={{
            pages: () => (
              <div className="phone-scroll">
                {problem && (
                  <p className="phone-problem mx-5 mt-3" role="alert">
                    {problem}
                  </p>
                )}
                {found ? (
                  found.length === 0 ? (
                    <p className="phone-empty">{t("No page matches your search.")}</p>
                  ) : (
                    <ul className="cursive-phone-list">
                      {found.map((path) => (
                        <li key={path}>
                          <PageRow
                            path={path}
                            title={titleOf(path, project.pages[path])}
                            kind={kinds.get(path) ?? "page"}
                            line={parentPath(path)}
                            busy={others.has(path)}
                            onOpen={() => show(path)}
                          />
                        </li>
                      ))}
                    </ul>
                  )
                ) : tree.length === 0 ? (
                  <p className="phone-empty">
                    {t(
                      "This project has no pages yet. Add one in the browser or the desktop app.",
                    )}
                  </p>
                ) : (
                  <>
                    {recent.length > 0 && (
                      <>
                        <h2 className="phone-group-title">{t("Recent")}</h2>
                        <ul className="cursive-phone-recent" aria-label={t("Recent")}>
                          {recent.slice(0, 8).map((entry) => (
                            <li key={entry.path}>
                              <button
                                type="button"
                                className="cursive-phone-recent-card"
                                onClick={() => show(entry.path)}
                              >
                                <KindIcon kind={kinds.get(entry.path) ?? "page"} />
                                <span className="cursive-phone-recent-title">
                                  {titleOf(entry.path, project.pages[entry.path])}
                                </span>
                                <span className="cursive-phone-recent-when">
                                  {recentLine(entry)}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                    <h2 className="phone-group-title">{t("All pages")}</h2>
                    <ul
                      className="cursive-phone-tree"
                      role="tree"
                      aria-label={t("All pages")}
                    >
                      <TreeRows
                        nodes={tree}
                        depth={0}
                        kinds={kinds}
                        closed={closed}
                        busy={others}
                        onToggle={toggle}
                        onOpen={show}
                      />
                    </ul>
                  </>
                )}
              </div>
            ),
            recent: () => (
              <div className="phone-scroll">
                {problem && (
                  <p className="phone-problem mx-5 mt-3" role="alert">
                    {problem}
                  </p>
                )}
                {recent.length === 0 ? (
                  <p className="phone-empty">
                    {t("The pages you open on this phone show here.")}
                  </p>
                ) : (
                  <ul className="cursive-phone-list">
                    {recent.map((entry) => (
                      <li key={entry.path}>
                        <PageRow
                          path={entry.path}
                          title={titleOf(entry.path, project.pages[entry.path])}
                          kind={kinds.get(entry.path) ?? "page"}
                          line={recentLine(entry)}
                          busy={others.has(entry.path)}
                          onOpen={() => show(entry.path)}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ),
            ask: () => (
              <PhoneAsk
                chat={chat}
                signedIn={Boolean(assistant)}
                server={server}
                onOpenQuote={(card) => show(card.path)}
              />
            ),
          }}
        />
      </div>
      <TabBar tabs={tabs} active={tab} onSelect={setTab} label={t("Views")} />

      {showNote && (
        <QuickNote
          id={id}
          project={project}
          write={write}
          onSaved={(path) => {
            closeNote();
            noteRecent(id, path, true);
            show(path);
          }}
          onClose={closeNote}
        />
      )}

      {setting && (
        <PhoneSettings
          account={settings}
          version={version}
          onClose={() => setSetting(false)}
        />
      )}

      {picking && (
        <Sheet title={name} onClose={() => setPicking(false)}>
          <ul className="phone-list">
            <li>
              <button
                type="button"
                className="phone-row"
                onClick={() => {
                  setPicking(false);
                  onProjects();
                }}
              >
                <Files className="size-5 text-muted-foreground" aria-hidden />
                <span className="flex-1">{t("Your projects")}</span>
                <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
              </button>
            </li>
            <li>
              <button
                type="button"
                className="phone-row"
                onClick={() => {
                  setPicking(false);
                  setSetting(true);
                }}
              >
                <Settings className="size-5 text-muted-foreground" aria-hidden />
                <span className="flex-1">{t("Settings")}</span>
                <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
              </button>
            </li>
          </ul>
          {shared && (
            <SharedActions
              shared={shared}
              words={{
                leave: t("Leave this project"),
                leaveTitle: t("Leave “{name}”?", { name }),
                leaveText: t(
                  "It goes from your projects. To open it again, ask {owner} for a new invite.",
                  { owner: shared.by },
                ),
                report: t("Report this project"),
              }}
            />
          )}
          <p
            role="status"
            className={cn(
              "mt-4 text-center text-sm",
              readOnly ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {readOnly
              ? t("You can read this project")
              : offline
                ? t("Your changes are on this phone")
                : saved
                  ? t("Saved in your account")
                  : t("Saving…")}
          </p>
        </Sheet>
      )}
    </div>
  );

  // A page opens over the tabs, which stay as they were under it. The app icon's Quick note
  // opens over the tabs.
  const shown = open && !shortcut && project.pages[open] !== undefined ? open : null;
  const screens: StackScreen[] = [{ key: "tabs", node: shell }];
  if (shown)
    screens.push({
      key: `page:${shown}`,
      node: (
        <PhonePage
          project={project}
          path={shown}
          kind={kinds.get(shown) ?? "page"}
          remote={remote[shown] ?? 0}
          readOnly={readOnly}
          write={write}
          addFiles={addFiles}
          canAddFiles={!offline && Boolean(store.writeFile)}
          onEdited={(path) => {
            noteRecent(id, path, true);
            setOpened((n) => n + 1);
          }}
          fileUrl={fileUrl}
          presence={presence}
          onOpen={show}
          onBack={() => setOpen(null)}
          openInBrowser={openInBrowser}
        />
      ),
    });
  return <Stack screens={screens} onBack={() => setOpen(null)} />;
}

/** "Lectures/Week 3": the folders a page is in, for a search result. */
const parentPath = (path: string) => {
  const at = path.lastIndexOf("/");
  return at < 0 ? "" : path.slice(0, at).split("/").join(" / ");
};

/** A page's icon, by what it is. */
export function KindIcon({ kind, className }: { kind: PageKind; className?: string }) {
  const Icon =
    kind === "slides"
      ? Presentation
      : kind === "poster"
        ? LayoutPanelTop
        : kind === "database"
          ? Database
          : kind === "quiz"
            ? CircleHelp
            : FileText;
  return <Icon className={cn("cursive-phone-kind", className)} aria-hidden />;
}

/** A page in a list: its icon, title and a line under it. */
function PageRow({
  title,
  kind,
  line,
  busy,
  onOpen,
}: {
  path: string;
  title: string;
  kind: PageKind;
  line?: string;
  /** Someone else is on this page now. */
  busy?: boolean;
  onOpen: () => void;
}) {
  const label = kindLabel(kind);
  return (
    <button type="button" className="cursive-phone-row" onClick={onOpen}>
      <KindIcon kind={kind} />
      <span className="cursive-phone-row-text">
        <span className="cursive-phone-row-title">{title}</span>
        {line && <span className="cursive-phone-row-line">{line}</span>}
      </span>
      {busy && (
        <span
          className="cursive-phone-busy"
          role="img"
          aria-label={t("Someone is on this page")}
          title={t("Someone is on this page")}
        />
      )}
      {label && <span className="cursive-phone-row-kind">{label}</span>}
    </button>
  );
}

/** The page tree: folders that open and close, pages that open. */
function TreeRows({
  nodes,
  depth,
  kinds,
  closed,
  busy,
  onToggle,
  onOpen,
}: {
  nodes: TreeNode[];
  depth: number;
  kinds: Map<string, PageKind>;
  closed: Set<string>;
  busy: Set<string | null>;
  onToggle: (path: string) => void;
  onOpen: (path: string) => void;
}) {
  return nodes.map((node) => {
    const pad = { paddingLeft: 14 + depth * 18 };
    if (node.kind === "folder") {
      const open = !closed.has(node.path);
      return (
        <li key={node.path} role="treeitem" aria-expanded={open}>
          <button
            type="button"
            className="cursive-phone-row"
            style={pad}
            onClick={() => onToggle(node.path)}
          >
            {open ? (
              <ChevronDown className="cursive-phone-caret" aria-hidden />
            ) : (
              <ChevronRight className="cursive-phone-caret" aria-hidden />
            )}
            <Folder className="cursive-phone-kind" aria-hidden />
            <span className="cursive-phone-row-text">
              <span className="cursive-phone-row-title">{node.label}</span>
            </span>
            <span className="cursive-phone-row-kind">{pagesIn(node)}</span>
          </button>
          {open && node.children.length > 0 && (
            <ul role="group">
              <TreeRows
                nodes={node.children}
                depth={depth + 1}
                kinds={kinds}
                closed={closed}
                busy={busy}
                onToggle={onToggle}
                onOpen={onOpen}
              />
            </ul>
          )}
        </li>
      );
    }
    const kind = kinds.get(node.path) ?? "page";
    const label = kindLabel(kind);
    // A database's entries open under it, like a folder's pages.
    const opens = node.children.length > 0;
    const open = opens && !closed.has(node.path);
    return (
      <li key={node.path} role="treeitem" aria-expanded={opens ? open : undefined}>
        <div className="cursive-phone-row" style={pad}>
          {opens ? (
            <button
              type="button"
              className="cursive-phone-caret-button"
              aria-label={
                open
                  ? t("Close {name}", { name: node.label })
                  : t("Open {name}", { name: node.label })
              }
              onClick={() => onToggle(node.path)}
            >
              {open ? (
                <ChevronDown className="cursive-phone-caret" aria-hidden />
              ) : (
                <ChevronRight className="cursive-phone-caret" aria-hidden />
              )}
            </button>
          ) : depth > 0 || nodes.some((other) => other.kind === "folder") ? (
            <span className="cursive-phone-caret" aria-hidden />
          ) : null}
          <button
            type="button"
            className="cursive-phone-row-open"
            onClick={() => onOpen(node.path)}
          >
            <KindIcon kind={kind} />
            <span className="cursive-phone-row-text">
              <span className="cursive-phone-row-title">{node.label}</span>
            </span>
            {busy.has(node.path) && (
              <span
                className="cursive-phone-busy"
                role="img"
                aria-label={t("Someone is on this page")}
                title={t("Someone is on this page")}
              />
            )}
            {label && <span className="cursive-phone-row-kind">{label}</span>}
          </button>
        </div>
        {open && (
          <ul role="group">
            <TreeRows
              nodes={node.children}
              depth={depth + 1}
              kinds={kinds}
              closed={closed}
              busy={busy}
              onToggle={onToggle}
              onOpen={onOpen}
            />
          </ul>
        )}
      </li>
    );
  });
}
