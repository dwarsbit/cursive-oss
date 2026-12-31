import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
} from "react";
import { connectNotifications, setPageOpener } from "@scholarkit/account-menu";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { AssistantError, serverTurn } from "@scholarkit/assistant";
import {
  transportFetch,
  type Account,
  type ServerProject,
} from "@scholarkit/editor/lib/account";
import { memoryAt } from "@scholarkit/editor/lib/memory";
import { connectTo, type Connect } from "@scholarkit/editor/lib/sync";
import { setPaperSearch, setWorkLookup } from "@scholarkit/editor/references/lookup";
import {
  accountBinderSource,
  setBinderSource,
} from "@scholarkit/editor/references/binders";
import { t } from "@scholarkit/i18n";
import { BookText } from "lucide-react";
import {
  AccountButton,
  AccountSide,
  PhoneApp,
  StoreServer,
  fileCache,
  freeShownFiles,
  loadPhoneStore,
  shownFiles,
  isOnline,
  subscribeOnline,
  withAiConsent,
  type SharedProject,
  type PhoneStore,
  indexedDbCache,
  indexedDbFiles,
  offlineConnect,
  type KeptCopies,
  type OpenAccount,
  type PhoneAccount,
  type ShownFiles,
} from "@scholarkit/mobile";
import {
  fromPhone,
  pageAddress,
  projectPage,
} from "@scholarkit/account-menu/addresses";
import { Server, desktopTransport } from "@/lib/server";
import { serverStore, type AssetSource, type ProjectInfo } from "@/lib/server-store";
import { usePresence } from "@/lib/presence";
import { lastPage } from "@/lib/phone";
import { AccountMenu } from "./AccountMenu";
import { Mark } from "./Mark";
import { NewPhoneProject } from "./phone/NewPhoneProject";
import type { PhoneAssistant } from "./phone/PhoneAsk";
import { PhoneProject } from "./phone/PhoneProject";
import { PhoneSettings } from "./phone/PhoneSettings";

/**
 * Cursive on the phone: notes and writing in the account's projects. Signed in to the
 * Scholarkit account, each project is kept on the phone, with the images opened on it, so it
 * opens and changes without a connection. Publishing, export and folders stay on the computer.
 */

const server = new Server(desktopTransport);
/** The assistant's turns go through the app, which adds the account's token. */
const phoneFetch = transportFetch(desktopTransport);
/** The phone's copies of the projects' documents. */
const projects = indexedDbCache("cursive-offline", "projects");
/** The phone's copies of the projects' files, such as images: the oldest opened go first. */
const files = fileCache(indexedDbFiles("cursive-files"));
const LAST = "cursive.phone.project";
/** The app's name, which no language translates. */
const APP_NAME = "Cursive";

/** The sync service on the account's server: wss: for https:. */
const syncAddress = async () =>
  `${(await invoke<string>("account_server")).replace(/^http/, "ws")}/api/sync`;

/** A live connection, signed in with a short ticket the account's token buys, anew on each reconnect. */
const connectPhone: Connect = async (id, doc) =>
  connectTo(await syncAddress(), async () => (await server.syncTicket(id)).ticket)(
    id,
    doc,
  );

/** The project's document from the phone's copy, kept in step with the server when it can be. */
const connect = offlineConnect(connectPhone, projects, {
  firstOpen: t("Connect to the internet to open this project for the first time."),
});

/** Where the project's name and role are kept for when the phone is offline. */
const infoKey = (id: string) => `cursive.phone.info.${id}`;

/** The project's name and role from the server, or the last answer when it can't be reached. */
const projectInfo = (id: string) => async (): Promise<ProjectInfo> => {
  try {
    const { name, writable } = await server.project(id);
    try {
      localStorage.setItem(infoKey(id), JSON.stringify({ name, writable }));
    } catch {
      // Asked again next time.
    }
    return { name, writable };
  } catch (error) {
    let kept: ProjectInfo | null;
    try {
      kept = JSON.parse(
        localStorage.getItem(infoKey(id)) ?? "null",
      ) as ProjectInfo | null;
    } catch {
      kept = null;
    }
    if (kept) return kept;
    throw error;
  }
};

/**
 * A project's files on the phone: from the phone's copy, or else through the app, which adds the
 * account's token, and kept for next time. The window shows them from addresses that are freed
 * with `free`.
 */
const phoneAssets = (id: string): AssetSource & Pick<ShownFiles, "free"> => {
  const shown = shownFiles();
  return {
    url: (ref) =>
      shown.url(ref, () =>
        files.read(ref.hash, () =>
          invoke<ArrayBuffer>("asset_read", { projectId: id, hash: ref.hash }),
        ),
      ),
    free: shown.free,
  };
};

/** Where an older app gets its update: Cursive's page, which links the stores. */
const openStore = () =>
  void invoke("open_in_browser", { url: "https://scholarkit.app/cursive" }).catch(
    () => {},
  );

const openLink = (url: string) =>
  void invoke("open_in_browser", { url }).catch(() => {});

/** Opens a page of the account in the browser, without the plans and credits it sells there. */
const openAccountPage = (path: string) =>
  void invoke<string>("account_server").then((url) =>
    invoke("open_in_browser", { url: pageAddress(fromPhone(path), url) }),
  );

/** A page of the project in the browser, where what the phone doesn't edit can be. */
const openPageInBrowser = (id: string) => (path: string) =>
  void invoke<string>("account_server").then((server) => {
    const url = new URL(projectPage("cursive", id, server));
    url.searchParams.set("page", path);
    return invoke("open_in_browser", { url: url.toString() });
  });

const loadUsage = () => server.usage();

/** The server's side of store purchases, and the phone's store, loaded once. */
const storeServer = new StoreServer(desktopTransport, "cursive");
const BUNDLE_ID = "com.dwarsbit.cursive";
let phoneStore: Promise<PhoneStore | null> | null = null;
const loadStore = () =>
  (phoneStore ??= loadPhoneStore(
    /Android/.test(navigator.userAgent) ? "android" : "ios",
  ).catch(() => null));

/**
 * Whether the app icon's Quick note was tapped, as `src-tauri/src/shortcut.rs` keeps it, and
 * how to say the note was taken: the app opens with a note.
 */
function useNoteWanted(): [boolean, () => void] {
  const [wanted, setWanted] = useState(false);
  useEffect(() => {
    let current = true;
    const take = () =>
      void invoke<string | null>("shortcut_take").then(
        (shortcut) => current && shortcut === "quick-note" && setWanted(true),
        () => {},
      );
    // Opened by the shortcut, and tapped while it runs.
    take();
    const stop = listen("shortcut", take);
    return () => {
      current = false;
      void stop.then((unlisten) => unlisten());
    };
  }, []);
  return [wanted, useCallback(() => setWanted(false), [])];
}

/** A project of the account, from the phone's copy and in step with the server. */
const projectStore = (id: string) => {
  const assets = phoneAssets(id);
  const store = serverStore(server, id, { connect, assets, info: projectInfo(id) });
  const close = store.close;
  // The files the window showed go with the project.
  return Object.assign(store, {
    close: () => {
      close();
      assets.free();
    },
  });
};

/** The account's menu and settings, on the list of projects and in an open one. */
function Side({
  account,
  onSignOut,
  onPlan,
  children,
}: OpenAccount & Pick<ComponentProps<typeof AccountSide>, "children">) {
  return (
    <AccountSide
      account={account}
      server={storeServer}
      loadStore={loadStore}
      bundleId={BUNDLE_ID}
      openLink={openLink}
      openAccountPage={openAccountPage}
      onPlan={onPlan}
      use="pages"
      menu={(place, upgrade) => (
        <AccountMenu
          place={place}
          account={account}
          loadUsage={loadUsage}
          onManage={() => openAccountPage("/account")}
          onUpgrade={upgrade}
          sellsInApp
          openLink={openLink}
          onSignOut={onSignOut}
        />
      )}
    >
      {children}
    </AccountSide>
  );
}

/** The avatar on the list of projects: the account, before a project is open. */
function ListAccount(props: OpenAccount) {
  const [open, setOpen] = useState(false);
  return (
    <Side {...props}>
      {({ settings }) => (
        <>
          <AccountButton account={props.account} onClick={() => setOpen(true)} />
          {open && (
            <PhoneSettings
              account={settings}
              version={__APP_VERSION__}
              onClose={() => setOpen(false)}
            />
          )}
        </>
      )}
    </Side>
  );
}

const fail = (error: unknown): never => {
  throw new Error(typeof error === "string" ? error : String(error));
};

function OpenProject({
  id,
  name,
  account,
  onHome,
  onGone,
  onSignOut,
  onPlan,
  page,
  noteWanted,
  onNoteTaken,
}: {
  id: string;
  name: string;
  account: Account;
  onHome: () => void;
  /** Left: back to the list without it. */
  onGone: () => void;
  onSignOut: () => Promise<void>;
  onPlan: (plan: string) => void;
  /** The page to go on with, from the list of projects. */
  page?: string;
  noteWanted: boolean;
  onNoteTaken: () => void;
}) {
  const store = useMemo(() => projectStore(id), [id]);
  const [saved, setSaved] = useState(true);
  const online = useSyncExternalStore(subscribeOnline, isOnline);
  const [writable, setWritable] = useState(true);
  const presence = usePresence(store.withPresence, account.id);
  // The account's notifications, under the bell beside the avatar.
  useEffect(() => connectNotifications(server.tasks(false)), []);
  // Its gear and its rows open pages of the account as the rest of this app does. Without
  // this the list would ask the web view for a new window, which a phone app doesn't have.
  useEffect(() => setPageOpener(openAccountPage), []);
  useEffect(() => {
    let current = true;
    void projectInfo(id)().then(
      (info) => current && setWritable(info.writable),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [id]);
  // Closed a moment after unmount: React runs effects twice in development, and the second run
  // keeps the same store, which must still be open.
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    clearTimeout(closing.current);
    const stop = store.onSaved(() => setSaved(store.saved()));
    return () => {
      stop();
      closing.current = setTimeout(() => store.close());
    };
  }, [store]);
  const assistant = useMemo<PhoneAssistant>(
    () => ({
      // Nothing goes to the model before the person allows it, once.
      turn: withAiConsent(
        serverTurn({ app: "cursive", project: () => id, fetch: phoneFetch }),
        () => new AssistantError("not_allowed", "Sending to Mistral isn't allowed."),
      ),
      usage: () => server.usage(),
      memory: memoryAt(server, "Cursive", { project: id }),
    }),
    [id],
  );
  // Shared by someone else: who, with leaving and reporting it. Asked online, as both need it.
  const [sharing, setSharing] = useState<ServerProject | null>(null);
  useEffect(() => {
    let current = true;
    void server.project(id).then(
      (found) => current && setSharing(found.role === "owner" ? null : found),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [id, online]);
  const sharedBy: SharedProject | null = sharing && {
    by: sharing.owner.name,
    // Through a team, access goes with the team, not with an invite.
    leave: sharing.team
      ? undefined
      : async () => {
          await server.removeMember(id, account.id);
          store.close();
          localStorage.removeItem(infoKey(id));
          await projects.remove(id).catch(() => {});
          onGone();
        },
    report: (report) => server.report({ about: "project", project: id, ...report }),
  };
  return (
    <Side account={account} onSignOut={onSignOut} onPlan={onPlan}>
      {({ menu, settings }) => (
        <PhoneProject
          id={id}
          store={store}
          name={name}
          readOnly={!writable}
          offline={!online}
          saved={saved}
          account={menu}
          presence={presence}
          onProjects={onHome}
          openInBrowser={openPageInBrowser(id)}
          assistant={assistant}
          settings={settings}
          version={__APP_VERSION__}
          shared={sharedBy}
          server={server}
          page={page}
          noteWanted={noteWanted}
          onNoteTaken={onNoteTaken}
        />
      )}
    </Side>
  );
}

/** Cursive's side of the phone shell: its Rust sign-in and its server. */
const account: PhoneAccount = {
  signedIn: () => invoke<boolean>("account_signed_in"),
  me: () => server.me(),
  signIn: (create) => invoke<Account>("account_sign_in", { create }).catch(fail),
  cancelSignIn: () => void invoke("account_cancel_sign_in"),
  signOut: () => invoke<void>("account_sign_out").catch(fail),
  projects: () => server.projects(),
  minVersion: () => server.mobileMinVersion(),
};

/** What signing out sends to the account and then clears from the phone. */
const kept: KeptCopies = {
  docs: projects,
  server,
  clear: async () => {
    freeShownFiles();
    await files.clear();
  },
};

export function Mobile() {
  const [noteWanted, noteTaken] = useNoteWanted();
  // DOIs, ISBNs, arXiv and PubMed IDs are looked up on our server, never at the source, and
  // so are papers by their title or authors. The account's binders are there to cite from.
  useEffect(() => {
    setWorkLookup((kind, id) => server.lookUpWork(kind, id));
    setPaperSearch((q) => server.searchPapers(q));
    setBinderSource(accountBinderSource(server, openAccountPage));
    return () => {
      setWorkLookup(null);
      setPaperSearch(null);
      setBinderSource(null);
    };
  }, []);
  return (
    <PhoneApp
      name={APP_NAME}
      icon={<Mark className="size-7" />}
      loadingIcon={<Mark className="size-[22px]" />}
      version={__APP_VERSION__}
      account={account}
      kept={kept}
      openStore={openStore}
      rememberKey={LAST}
      words={{
        tagline: t("Your notes and writing, on your phone."),
        accountLine: t("One Scholarkit account for Cursive, Binder and Waypoint."),
        opening: t("Opening Cursive…"),
        openingList: t("Opening your projects…"),
        title: t("Projects"),
        listTitle: t("Your projects"),
        empty: t("No projects yet"),
        offline: t(
          "The projects you opened on this phone still open. Connect to make a new one.",
        ),
        create: t("New project"),
        resume: t("Continue writing"),
      }}
      tile={<BookText />}
      resume={lastPage}
      menu={(open) => <ListAccount {...open} />}
      newProject={(sheet) => (
        <NewPhoneProject server={server} openStore={projectStore} {...sheet} />
      )}
    >
      {({ project, place, account: signedIn, onHome, onGone, onSignOut, onPlan }) => (
        <OpenProject
          id={project.id}
          name={project.name}
          account={signedIn}
          onHome={onHome}
          onGone={onGone}
          onSignOut={onSignOut}
          onPlan={onPlan}
          page={place}
          noteWanted={noteWanted}
          onNoteTaken={noteTaken}
        />
      )}
    </PhoneApp>
  );
}
