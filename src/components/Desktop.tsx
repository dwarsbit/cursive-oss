import { invoke } from "@tauri-apps/api/core";
import { useCallback, useEffect, useMemo, useState } from "react";
import App, { type Status } from "@/App";
import { AccountDialog, type AccountAsk } from "@/components/AccountDialog";
import { AccountMenu } from "@/components/AccountMenu";
import { desktopTurn } from "@/lib/assistant/transport";
import { Mark } from "@/components/Mark";
import { AppLoading } from "@scholarkit/editor/components/AppShell";
import { HEADER_BUTTON } from "@scholarkit/editor/components/Dialog";
import { ProjectPicker } from "@/components/ProjectPicker";
import { usePosterSite } from "@/posters/use-site";
import { PublishDialog } from "@/components/PublishDialog";
import { useSitesHost } from "@/lib/sites-host";
import { ShareDialog } from "@scholarkit/editor/components/ShareDialog";
import { desktopStore } from "@/lib/desktop-store";
import { liveFolder, type LiveFolder } from "@/lib/live-folder";
import { usePresence } from "@/lib/presence";
import { connectTo, type Presence } from "@scholarkit/editor/lib/sync";
import {
  folderSync,
  type FolderSync,
  type Link,
  type SyncState,
} from "@scholarkit/editor/lib/link-sync";
import {
  AGREEMENT_DRAFT_PDF,
  AgreementProvider,
  AppSwitcher,
  connectTasks,
  FeedbackProvider,
  setSystemNotifier,
  SupportProvider,
  systemDetails,
  TaskTray,
  UpgradeProvider,
} from "@scholarkit/account-menu";
import { contactSupportSignedOut } from "@scholarkit/editor/lib/account";
import { hasWindowButtons, openExternal } from "@scholarkit/editor/lib/platform";
import { forgetFolder, loadFolder, saveFolder } from "@/lib/prefs";
import { useSyncSetting } from "@scholarkit/editor/lib/sync-setting";
import { folderMemoryId, memoryAt } from "@scholarkit/editor/lib/memory";
import { updater } from "@/lib/updates";
import type { ProjectStore } from "@/lib/project";
import {
  desktopSaveFile,
  desktopTransport,
  Server,
  ServerError,
  type Account,
  type ServerProject,
} from "@/lib/server";
import { writingChecks } from "@/lib/writing";
import { t } from "@scholarkit/i18n";
import { saveBeforeSwitch } from "@/lib/languages";
import { setPaperSearch, setWorkLookup } from "@scholarkit/editor/references/lookup";
import {
  accountBinderSource,
  setBinderSource,
} from "@scholarkit/editor/references/binders";
import { pageAddress } from "@scholarkit/account-menu/addresses";
import { workPage } from "@scholarkit/account-menu/work";

const server = new Server(desktopTransport);
const reportActivation = () => void server.reportActivation();

/** The account's usage for the account menu. */
const loadUsage = () => server.usage();

/** The assistant on our model, through the account: the desktop app asks from Rust. */
const ASSISTANT = { turn: desktopTurn, usage: loadUsage };

/** Where the ids of folders outside the account are kept, for the assistant's memory. */
const MEMORY_FOLDERS = "cursive.memoryFolders";

/** Opens a page of Scholarkit (the account, a binder, a project) on its host, in the browser. */
const openAccountPage = (path: string) =>
  void invoke<string>("account_server")
    .then((url) => invoke("open_in_browser", { url: pageAddress(path, url) }))
    .catch(() => {});

const fail = (error: unknown): never => {
  throw new Error(typeof error === "string" ? error : String(error));
};

/** The folder's own name: the last part of its path. */
const folderName = (dir: string) =>
  dir
    .replace(/[\\/]+$/, "")
    .split(/[\\/]/)
    .pop() || "Notes";

/** A name a folder can have: a project's name without the marks a file system refuses. */
const asFolderName = (name: string) =>
  name
    .replace(/[\\/:*?"<>|\p{Cc}]/gu, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s.]+|[\s.]+$/g, "") || "Notes";

const STATUS: Record<Exclude<SyncState["kind"], "error">, Status> = {
  syncing: { text: t("Saved. Syncing…") },
  synced: { text: t("Saved and synced"), done: true },
  offline: { text: t("Saved. Not synced: the server can't be reached"), warn: true },
  "signed-out": { text: t("Saved. Sign in to sync"), warn: true },
  gone: {
    text: t("Saved. Not synced: this project is no longer in your account"),
    warn: true,
  },
};

/** An open folder: its store, and its sync when it is linked and signed in. */
interface Session {
  id: number;
  dir: string;
  store: ProjectStore & { flush: () => Promise<void> };
  appStore: ProjectStore;
  projectId: string | null;
  /** The project in the account, with your role in it; null when unknown. */
  info: ServerProject | null;
  sync: FolderSync | null;
  /** A shared project's live connection: see live-folder.ts. */
  live: LiveFolder | null;
  /** Connects live when the project is shared with others and isn't live yet. */
  goLive(): Promise<void>;
  /** Stops syncing and keeps where the project's document is. */
  close(): void;
}

let sessions = 0;

/** Folders whose project is being made, so two opens at once make one. */
const linking = new Map<string, Promise<Link>>();

/** Gives the folder its project in the account, made now, and keeps the link with the app. */
function linkFolder(dir: string): Promise<Link> {
  const pending = linking.get(dir);
  if (pending) return pending;
  const work = (async () => {
    const project = await server.createProject(folderName(dir), "linked");
    const link = { projectId: project.id, state: "" };
    await invoke("link_save", { dir, projectId: link.projectId, state: link.state });
    return link;
  })().finally(() => linking.delete(dir));
  linking.set(dir, work);
  return work;
}

/** How often a window that comes back asks again whether the project became shared. */
const ASK_SHARED_EVERY = 30_000;

/** The sync service's address on the account's server: wss: for https:. */
const syncAddress = async () =>
  `${(await invoke<string>("account_server")).replace(/^http/, "ws")}/api/sync`;

/**
 * Opens a folder as the project. With sync on (Settings, Account), a folder without its project
 * in the account gets one, signed in; with sync off, no folder syncs, and links stay for later.
 */
async function openSession(
  dir: string,
  signedIn: boolean,
  syncOn: boolean,
): Promise<Session> {
  const store = desktopStore(dir);
  const session: Session = {
    id: ++sessions,
    dir,
    store,
    appStore: store,
    projectId: null,
    info: null,
    sync: null,
    live: null,
    goLive: () => Promise.resolve(),
    close: () => void store.flush().catch(() => {}),
  };
  if (!syncOn) return session;
  let link = await invoke<Link | null>("link_load", { dir }).catch(() => null);
  // Offline, the folder opens on its own; the next open tries again.
  if (!link && signedIn) link = await linkFolder(dir).catch(() => null);
  if (!link) return session;
  session.projectId = link.projectId;
  if (!signedIn) return session;

  // A project you can only read syncs one way. Unreachable, it is taken as yours.
  session.info = await server.project(link.projectId).catch(() => null);
  const writable = session.info?.writable ?? true;
  const projectId = link.projectId;
  const live = liveFolder(
    {
      writePage: (path, source) => store.writePage(path, source),
      remove: (path) => store.remove(path),
    },
    writable,
  );
  let closing = false;
  const sync = folderSync({
    server,
    folder: store.folder,
    link,
    writable,
    transfer: {
      stored: async () => new Set((await server.assets(projectId)).map((a) => a.hash)),
      upload: (path, ref) =>
        invoke<void>("link_upload_file", {
          dir,
          path,
          projectId,
          hash: ref.hash,
          contentType: ref.type,
        }),
      download: (path, ref) =>
        invoke<void>("link_download_file", { dir, path, projectId, hash: ref.hash }),
    },
    saveLink: (next) =>
      // Once the window closes, the live document is kept instead: it is newer.
      closing && live.doc()
        ? Promise.resolve()
        : invoke<void>("link_save", {
            dir,
            projectId: next.projectId,
            state: next.state,
          }),
    live: () => live.forRun(),
    afterRun: (next) => live.adopt(next.state),
  });
  session.sync = sync;
  session.live = live;
  live.onFiles(() => sync.touch());

  let trying: Promise<void> | null = null;
  session.goLive = () => {
    if (trying) return trying;
    if (live.connected() || closing) return Promise.resolve();
    trying = (async () => {
      await first;
      const ticket = await server.syncTicket(projectId);
      if (!ticket.shared) return;
      if (!live.doc()) {
        live.begin();
        await sync.run();
      }
      // The first ticket opens the connection; each reconnect asks for a new one.
      let fresh: string | null = ticket.ticket;
      await live.connect(
        projectId,
        connectTo(await syncAddress(), async () => {
          const ticket = fresh ?? (await server.syncTicket(projectId)).ticket;
          fresh = null;
          return ticket;
        }),
      );
    })()
      .catch(() => {})
      .finally(() => {
        trying = null;
      });
    return trying;
  };
  session.close = () => {
    closing = true;
    sync.stop();
    const state = live.state();
    live.close();
    void store.flush().catch(() => {});
    if (state) void invoke("link_save", { dir, projectId, state }).catch(() => {});
  };

  const first = sync.run();
  const touched = <T,>(work: Promise<T>) => {
    sync.touch();
    return work;
  };
  session.appStore = {
    ...store,
    // The folder is read after the first sync, or after a few seconds without one.
    load: async () => {
      await Promise.race([first, new Promise((done) => setTimeout(done, 5_000))]);
      return store.load();
    },
    subscribe: (listener) => {
      const runs = sync.onChanges(listener);
      const others = live.onChanges(listener);
      return () => {
        runs();
        others();
      };
    },
    onFiles: sync.onFiles,
    writePage: (path, source) => {
      live.edit({ kind: "write", path, source });
      return touched(store.writePage(path, source));
    },
    writeFile: (path, data) => touched(store.writeFile!(path, data)),
    rename: (from, to) => {
      live.edit({ kind: "rename", from, to });
      return touched(store.rename(from, to));
    },
    remove: (path) => {
      live.edit({ kind: "remove", path });
      return touched(store.remove(path));
    },
  };
  return session;
}

/**
 * The desktop app: a project is a folder on disk, by default one in
 * the Cursive folder in your home folder. Shows the project that was
 * open last, or the projects to pick from. Signed in to a Polemic
 * account, a project can sync with the account and be published.
 */
export function Desktop() {
  // DOIs, ISBNs, arXiv and PubMed IDs are looked up on the server, never at the source,
  // and so are papers by their title or authors.
  useEffect(() => {
    setWorkLookup((kind, id) => server.lookUpWork(kind, id));
    setPaperSearch(
      (q) => server.searchPapers(q),
      () => openAccountPage("/account#plan"),
    );
    return () => {
      setWorkLookup(null);
      setPaperSearch(null);
    };
  }, []);
  const [folder, setFolder] = useState(loadFolder);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  // Signed in, citing searches the account's binders too.
  useEffect(() => {
    setBinderSource(signedIn ? accountBinderSource(server, openAccountPage) : null);
    return () => setBinderSource(null);
  }, [signedIn]);
  useEffect(
    () => (signedIn ? connectTasks(server.tasks(false)) : undefined),
    [signedIn],
  );
  // What arrives in the account's notifications while the window is in the background.
  useEffect(
    () =>
      setSystemNotifier((title, body) => {
        void invoke("system_notify", { title, body }).catch(() => {});
      }),
    [],
  );
  const [account, setAccount] = useState<Account | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  // Counts the changes to the folder's link: each one opens the folder anew.
  const [linked, setLinked] = useState(0);
  const [syncOn, setSyncOn] = useSyncSetting("cursive");
  const sync = signedIn ? { on: syncOn, set: setSyncOn } : undefined;
  const [syncState, setSyncState] = useState<SyncState | null>(null);
  // Whether the open project is connected live, with others to see.
  const [live, setLive] = useState(false);
  const withPresence = useCallback(
    (listener: (presence: Presence) => void) => session?.live?.withPresence(listener),
    [session],
  );
  const presence = usePresence(withPresence, account?.id ?? null);
  const [dialog, setDialog] = useState<
    { ask: AccountAsk; note?: string } | "publish" | "share" | null
  >(null);
  // A picture made in a small app opens there, from the project in the account.
  const workProject = signedIn && session?.info?.writable ? session.projectId : null;
  const openWork = useCallback(
    (path: string) => {
      const page = workProject && workPage(workProject, path);
      if (page) openAccountPage(page);
    },
    [workProject],
  );
  // A poster's QR code opens its page on the project's site; loaded again after publishing.
  const sites = useSitesHost(signedIn ? server : null, session?.projectId);
  const posterSite = usePosterSite(
    signedIn ? server : null,
    session?.projectId ?? null,
    dialog === "publish",
  );

  // The macOS window buttons sit over the app's top left corner, which
  // makes room for them. A full-screen window has none.
  useEffect(() => {
    if (!hasWindowButtons) return;
    const root = document.documentElement;
    root.classList.add("window-buttons");
    let live = true;
    let stop: (() => void) | undefined;
    void import("@tauri-apps/api/window")
      .then(async ({ getCurrentWindow }) => {
        const appWindow = getCurrentWindow();
        const sync = () =>
          void appWindow.isFullscreen().then(
            (full) => live && root.classList.toggle("window-buttons", !full),
            () => {},
          );
        sync();
        const unlisten = await appWindow.onResized(sync);
        if (live) stop = unlisten;
        else unlisten();
      })
      .catch(() => {});
    return () => {
      live = false;
      stop?.();
    };
  }, []);

  // A switch to another interface language reloads the window: the open project is saved first.
  useEffect(() => {
    if (!session) return;
    return saveBeforeSwitch(() => session.store.flush());
  }, [session]);

  // A restart to install an update saves the open project first.
  useEffect(() => {
    if (!session || !updater) return;
    return updater.saveWith(() => session.store.flush());
  }, [session]);

  useEffect(() => {
    invoke<boolean>("account_signed_in").then(setSignedIn, () => setSignedIn(false));
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    let current = true;
    server.me().then(
      (me) => {
        if (!current) return;
        if (me) setAccount(me);
        else setSignedIn(false);
      },
      () => {},
    );
    return () => {
      current = false;
    };
  }, [signedIn]);

  useEffect(() => {
    if (!folder || signedIn === null) return;
    let current = true;
    let opened: Session | null = null;
    void openSession(folder, signedIn, syncOn).then((next) => {
      if (!current) {
        next.close();
        return;
      }
      opened = next;
      setSession(next);
      setLive(false);
      setSyncState(next.sync?.state() ?? null);
      next.sync?.onState((state) => {
        if (!current) return;
        setSyncState(state);
        if (state.kind === "signed-out") setSignedIn(false);
      });
      // A project shared with others connects live once the first run is done.
      next.live?.withPresence(() => current && setLive(true));
      next.live?.onLost(() => current && setLive(false));
      void next.goLive();
    });
    return () => {
      current = false;
      opened?.close();
    };
  }, [folder, signedIn, linked, syncOn]);

  // Pages still waiting to be written are written before the window
  // closes, and a window that comes back syncs, and connects live when
  // the project became shared or the connection was lost.
  useEffect(() => {
    if (!session) return;
    let asked = Date.now();
    const onHide = () => void session.store.flush().catch(() => {});
    const onFocus = () => {
      void session.sync?.run();
      if (Date.now() - asked < ASK_SHARED_EVERY) return;
      asked = Date.now();
      void session.goLive();
    };
    window.addEventListener("pagehide", onHide);
    window.addEventListener("blur", onHide);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("blur", onHide);
      window.removeEventListener("focus", onFocus);
    };
  }, [session]);

  /** Opens a folder as the project, and puts it at the top of the recent ones. */
  const openProject = useCallback(async (dir: string) => {
    const opened = await invoke<{ path: string }>("projects_opened", { dir }).catch(
      fail,
    );
    saveFolder(opened.path);
    setFolder(opened.path);
  }, []);

  // The project that was open last comes back, unless its folder is gone.
  useEffect(() => {
    const last = loadFolder();
    if (!last) return;
    invoke<{ path: string }>("projects_opened", { dir: last }).then(
      (opened) => {
        saveFolder(opened.path);
        setFolder(opened.path);
      },
      () => {
        forgetFolder();
        setFolder(null);
      },
    );
  }, []);

  const closeProject = () => {
    session?.close();
    forgetFolder();
    setFolder(null);
  };

  const renameProject = async (name: string) => {
    if (!folder || !session) return;
    await session.store.flush();
    const moved = await invoke<string>("projects_rename", { dir: folder, name }).catch(
      fail,
    );
    // The project in the account gets the name too, when it is yours to rename.
    if (session.projectId && signedIn) {
      await server.renameProject(session.projectId, name).catch(() => {});
    }
    saveFolder(moved);
    setFolder(moved);
  };

  const openUrl = useCallback(
    (url: string | Promise<string>) =>
      void Promise.resolve(url)
        .then((known) => invoke("open_in_browser", { url: known }))
        .catch(() => {}),
    [],
  );

  const signIn = async (create: boolean) => {
    setAccount(await invoke<Account>("account_sign_in", { create }).catch(fail));
    setSignedIn(true);
  };

  const signOut = async () => {
    await invoke("account_sign_out").catch(fail);
    setAccount(null);
    setSignedIn(false);
  };

  const turnOnSync = async () => {
    await session?.store.flush();
    setSyncOn(true);
  };

  const unlink = async () => {
    if (!folder) return;
    await invoke("link_remove", { dir: folder }).catch(fail);
    setLinked((n) => n + 1);
  };

  const openFromAccount = async (project: ServerProject) => {
    const dir = await invoke<string>("projects_create", {
      name: asFolderName(project.name),
      unique: true,
    }).catch(fail);
    await invoke("link_save", { dir, projectId: project.id, state: "" }).catch(fail);
    // A project opened from the account is one to sync.
    setSyncOn(true);
    await openProject(dir);
    setLinked((n) => n + 1);
    setDialog(null);
  };

  const publish = () => {
    if (!signedIn) {
      setDialog({
        ask: "sync",
        note: t("Sign in to publish this project as a site."),
      });
    } else if (!session?.sync || !session.projectId) {
      setDialog({
        ask: "sync",
        note: t("To publish this project, turn on syncing first."),
      });
    } else setDialog("publish");
  };

  const share = () => {
    if (!signedIn) {
      setDialog({
        ask: "sync",
        note: t("Sign in to share this project with others."),
      });
    } else if (!session?.projectId || !session.info) {
      setDialog({
        ask: "sync",
        note: t("To share this project, turn on syncing first."),
      });
    } else setDialog("share");
  };

  /** You left a project someone shared: the folder stays, and no longer syncs. */
  const left = async () => {
    setDialog(null);
    await unlink();
  };

  // Grammar goes through the account's server; spelling needs no account.
  const dir = session?.dir;
  const writing = useMemo(
    () =>
      dir === undefined
        ? undefined
        : writingChecks(dir, signedIn ? server.checkGrammar : undefined),
    [dir, signedIn],
  );

  // The assistant on our model and its memory: a linked folder remembers as its project in the
  // account, any other folder by an id kept with the app.
  const assistant = useMemo(() => {
    if (!signedIn || !session) return undefined;
    const folderId = session.projectId
      ? null
      : folderMemoryId(MEMORY_FOLDERS, session.dir);
    const place = session.projectId
      ? { project: session.projectId }
      : folderId
        ? { folder: folderId }
        : {};
    return {
      ...ASSISTANT,
      memory: memoryAt(server, "Cursive", place),
      onPlans: () => openAccountPage("/account#plan"),
      ai: session.info?.policies?.ai,
    };
  }, [signedIn, session]);

  // Work in the background belongs to the project in the account, or to the folder.
  const place = useMemo(
    () =>
      !session
        ? undefined
        : session.projectId
          ? { project: session.projectId }
          : { device: folderMemoryId(MEMORY_FOLDERS, session.dir) ?? "here" },
    [session],
  );

  const status = useMemo<Status | undefined>(() => {
    if (!session?.projectId) return undefined;
    if (!signedIn) return STATUS["signed-out"];
    if (!syncState) return undefined;
    return syncState.kind === "error"
      ? {
          text: t("Saved. Not synced: {message}", { message: syncState.message }),
          warn: true,
        }
      : STATUS[syncState.kind];
  }, [session, signedIn, syncState]);

  const accountDialog = dialog && dialog !== "publish" && dialog !== "share" && (
    <AccountDialog
      ask={dialog.ask}
      signedIn={signedIn === true}
      note={dialog.note}
      onSignIn={async (create) => {
        await signIn(create);
        // Signed in, and nothing left to ask: the project syncs already.
        if (dialog.ask === "sign-in" || (dialog.ask === "sync" && syncOn)) {
          setDialog(null);
        }
      }}
      onCancelSignIn={() => void invoke("account_cancel_sign_in")}
      onLink={async () => {
        await turnOnSync();
        // On the start screen, it was asked to open a project from the account.
        setDialog(folder ? null : { ask: "projects" });
      }}
      listProjects={() => server.projects()}
      onOpenProject={openFromAccount}
      onClose={() => setDialog(null)}
    />
  );

  if (!folder) {
    return (
      <>
        <ProjectPicker
          onOpen={openProject}
          onOpenFromAccount={() =>
            setDialog(
              signedIn && !syncOn
                ? {
                    ask: "sync",
                    note: t(
                      "To open projects from your account, turn on syncing first.",
                    ),
                  }
                : { ask: "projects" },
            )
          }
          account={
            signedIn ? (
              <AccountMenu
                account={account}
                loadUsage={loadUsage}
                sync={sync}
                onManage={() => openAccountPage("/account")}
                onUpgrade={openAccountPage}
                openLink={openExternal}
                onSignOut={signOut}
              />
            ) : signedIn === false ? (
              <button
                type="button"
                className={HEADER_BUTTON}
                onClick={() => setDialog({ ask: "sign-in" })}
              >
                {t("Sign in")}
              </button>
            ) : undefined
          }
        />
        {accountDialog}
        <TaskTray app="cursive" openPage={openAccountPage} />
      </>
    );
  }

  if (!session || session.dir !== folder) {
    return (
      <AppLoading
        mark={<Mark className="size-[22px]" />}
        status={t("Opening your project…")}
      />
    );
  }

  return (
    <UpgradeProvider
      onUpgrade={signedIn ? openAccountPage : null}
      openLink={openExternal}
    >
      <SupportProvider
        app="cursive"
        account={signedIn ? account : null}
        plan={account?.plan}
        details={systemDetails(__APP_VERSION__, "desktop")}
        send={async (message) =>
          signedIn
            ? server.contactSupport(message)
            : contactSupportSignedOut(await invoke<string>("account_server"), message)
        }
        openLink={openExternal}
      >
        <FeedbackProvider
          app="cursive"
          account={signedIn ? account : null}
          version={__APP_VERSION__}
          send={(feedback) => server.rateExperience(feedback)}
          shouldAsk={() => server.shouldAskRating("cursive")}
        >
          <App
            key={session.id}
            store={session.appStore}
            place={place}
            openPage={openAccountPage}
            writing={writing}
            sites={sites}
            onOpenWork={workProject ? openWork : undefined}
            posterSite={posterSite}
            switcher={
              <AppSwitcher
                app="cursive"
                openPage={openAccountPage}
                list={{ label: t("All projects"), onSelect: closeProject }}
              >
                <Mark className="size-[22px]" />
              </AppSwitcher>
            }
            onSwitchProject={closeProject}
            onRenameProject={renameProject}
            activation={
              signedIn ? { project: session.dir, report: reportActivation } : undefined
            }
            status={status}
            presence={live ? presence : undefined}
            assistant={assistant}
            sync={sync}
            accountSettings={
              signedIn === null ? undefined : (
                <AccountMenu
                  place="settings"
                  signedIn={signedIn}
                  onSignIn={() => setDialog({ ask: "sign-in" })}
                  account={account}
                  loadUsage={loadUsage}
                  sync={sync}
                  onManage={() => openAccountPage("/account")}
                  onUpgrade={openAccountPage}
                  openLink={openExternal}
                  onSignOut={signOut}
                />
              )
            }
            onShare={share}
            onPublish={
              (!session.info || session.info.role === "owner") &&
              session.info?.policies?.publishing !== false
                ? publish
                : undefined
            }
            actions={(ask) => (
              <>
                {ask}
                {signedIn ? (
                  <AccountMenu
                    account={account}
                    loadUsage={loadUsage}
                    sync={sync}
                    onManage={() => openAccountPage("/account")}
                    onUpgrade={openAccountPage}
                    openLink={openExternal}
                    onSignOut={signOut}
                  />
                ) : (
                  <button
                    type="button"
                    className={HEADER_BUTTON}
                    onClick={() => setDialog({ ask: "sign-in" })}
                  >
                    {t("Sign in")}
                  </button>
                )}
              </>
            )}
          />
          {accountDialog}
          {dialog === "share" && session.info && account && (
            <ShareDialog
              shared="project"
              server={server}
              project={session.info}
              me={account}
              onLeft={() => void left()}
              openPlans={() =>
                void invoke<string>("account_server").then((url) =>
                  openUrl(`${url}/account#plan`),
                )
              }
              onClose={() => {
                setDialog(null);
                void session.goLive();
              }}
            />
          )}
          {dialog === "publish" && session.projectId && (
            <AgreementProvider
              client={server.agreements}
              name={account?.name ?? ""}
              openPdf={() => openAccountPage(AGREEMENT_DRAFT_PDF)}
              // Learners sign in to the sites of Pro accounts only.
              off={account?.plan !== "pro"}
            >
              <PublishDialog
                server={server}
                projectId={session.projectId}
                prepare={async () => {
                  await session.sync?.run();
                  const state = session.sync?.state();
                  if (state && state.kind !== "synced") {
                    throw new ServerError(
                      0,
                      "not_synced",
                      t(
                        "The project couldn't be synced, so the site would be out of date. Try again when you're online.",
                      ),
                    );
                  }
                }}
                openUrl={openUrl}
                openAccount={() =>
                  void invoke<string>("account_server").then((url) =>
                    openUrl(`${url}/account`),
                  )
                }
                openPlans={() =>
                  void invoke<string>("account_server").then((url) =>
                    openUrl(`${url}/account#plan`),
                  )
                }
                openPage={(path) =>
                  void invoke<string>("account_server").then((url) =>
                    openUrl(pageAddress(path, url)),
                  )
                }
                saveFile={desktopSaveFile}
                onClose={() => setDialog(null)}
              />
            </AgreementProvider>
          )}
        </FeedbackProvider>
      </SupportProvider>
    </UpgradeProvider>
  );
}
