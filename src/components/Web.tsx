import {
  AGREEMENT_DRAFT_PDF,
  AgreementProvider,
  AppSwitcher,
  connectTasks,
  FeedbackProvider,
  onAccountChange,
  ProjectsPage,
  SupportProvider,
  systemDetails,
  TaskTray,
  UpgradeProvider,
} from "@scholarkit/account-menu";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import App, { type Status } from "@/App";
import {
  BUTTON,
  Dialog,
  messageOf,
  PRIMARY_BUTTON,
} from "@scholarkit/editor/components/Dialog";
import { usePosterSite } from "@/posters/use-site";
import { PublishDialog, type PublishPage } from "@/components/PublishDialog";
import { useSitesHost } from "@/lib/sites-host";
import { ShareDialog } from "@scholarkit/editor/components/ShareDialog";
import { usePresence } from "@/lib/presence";
import {
  browserSaveFile,
  browserTransport,
  Server,
  type Account,
  type ServerProject,
} from "@/lib/server";
import { writingChecks } from "@/lib/writing";
import { serverStore } from "@/lib/server-store";
import { TEMPLATES, templatePages } from "@/templates";
import { Mark } from "./Mark";
import { AccountMenu } from "./AccountMenu";
import { serverTurn } from "@scholarkit/assistant";
import { AppLoading } from "@scholarkit/editor/components/AppShell";
import { webAddresses } from "@/lib/web-address";
import { useProjectStart } from "@scholarkit/account-menu/starts";
import {
  accountPage,
  pageAddress,
  signInPage,
  unavailablePage,
} from "@scholarkit/account-menu/addresses";
import { workPage } from "@scholarkit/account-menu/work";
import { ServerError } from "@scholarkit/editor/lib/account";
import { BLANK, StartTemplates } from "./StartTemplates";
import {
  START_INPUT,
  StartFooter,
  StartPage,
} from "@scholarkit/editor/components/StartPage";
import { t } from "@scholarkit/i18n";
import { saveBeforeSwitch } from "@/lib/languages";
import { saveOpenPage } from "@/lib/prefs";
import { memoryAt } from "@scholarkit/editor/lib/memory";
import { setPaperSearch, setWorkLookup } from "@scholarkit/editor/references/lookup";
import {
  accountBinderSource,
  setBinderSource,
} from "@scholarkit/editor/references/binders";

const server = new Server(browserTransport);

/** The account's usage for the account menu. */
const loadUsage = () => server.usage();

/** The assistant on our model, through the account's session. */
const ASSISTANT = { turn: serverTurn({ app: "cursive" }), usage: loadUsage };

/** The app's addresses on its own host: the list at /projects, one at /projects/<id>. */
const ADDRESS = webAddresses(import.meta.env.BASE_URL);

/** Cursive's icon at the top left, with the list of Scholarkit's apps. */
const switcher = (
  <AppSwitcher app="cursive">
    <Mark className="size-[22px]" />
  </AppSwitcher>
);

const subscribeToAddress = (listener: () => void) => {
  window.addEventListener("popstate", listener);
  return () => window.removeEventListener("popstate", listener);
};

function go(path: string) {
  window.history.pushState(null, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

const openUrl = (url: string | Promise<string>) => {
  if (typeof url === "string") return void window.open(url, "_blank", "noopener");
  // An address that is still on its way gets its tab now: a browser blocks one after the wait.
  const tab = window.open("about:blank", "_blank");
  if (tab) tab.opener = null;
  url.then(
    (known) =>
      tab ? tab.location.replace(known) : window.open(known, "_blank", "noopener"),
    () => tab?.close(),
  );
};

/** The avatar at the end of the header, as in the desktop app, without its syncing: here the account holds every project. */
const accountMenu = (account: Account, place?: "settings") => (
  <AccountMenu
    place={place}
    account={account}
    loadUsage={loadUsage}
    external={false}
    onManage={() => window.location.assign(accountPage("/account"))}
    onUpgrade={(path) => window.location.assign(accountPage(path))}
    onSignOut={async () => {
      await server.signOut();
      window.location.assign(signInPage());
    }}
  />
);

/**
 * Writes pages to a new project and waits until the server has them. A project that has pages
 * already stays as it is.
 */
async function fill(id: string, pages: Record<string, string>) {
  const store = serverStore(server, id);
  try {
    const { pages: there } = await store.load();
    if (Object.keys(there).length > 0) return;
    const saved = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(
        () =>
          reject(new Error(t("The template's pages couldn't be saved. Try again."))),
        15_000,
      );
      store.onSaved(() => {
        if (!store.saved()) return;
        clearTimeout(timer);
        resolve();
      });
    });
    for (const [path, source] of Object.entries(pages)) {
      await store.writePage(path, source);
    }
    await saved;
  } finally {
    store.close();
  }
}

/** A new project, made in the account: its name and what it starts with. */
function ProjectForm() {
  const [name, setName] = useState("");
  const [start, setStart] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);

  const create = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const project = await server.createProject(name.trim(), "online");
      if (start !== BLANK) await fill(project.id, templatePages(start));
      go(ADDRESS.of(project.id));
    } catch (error) {
      setProblem(messageOf(error));
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        // An empty name has nothing to create: point at the field.
        if (name.trim() === "") nameInput.current?.focus();
        else void create();
      }}
    >
      <input
        ref={nameInput}
        autoFocus
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder={t("Name, such as Lecture notes")}
        aria-label={t("Project name")}
        maxLength={120}
        className={START_INPUT}
      />
      <StartTemplates value={start} onChange={setStart} disabled={busy} />
      {problem && (
        <p className="mt-2 text-xs text-destructive" role="alert">
          {problem}
        </p>
      )}
      <StartFooter
        create={
          <button type="submit" disabled={busy} className={PRIMARY_BUTTON}>
            {t("Create")}
          </button>
        }
      />
    </form>
  );
}

/** The page of an account with no projects yet: the form for the first one. */
function FirstProject({ account }: { account: Account }) {
  useEffect(() => {
    document.title = t("New project · Cursive");
  }, []);
  return (
    <StartPage
      mark={<Mark className="size-11" />}
      title={t("New Cursive project")}
      guide="https://scholarkit.app/docs/cursive/getting-started/"
      corner={switcher}
      account={accountMenu(account)}
    >
      <ProjectForm />
    </StartPage>
  );
}

/** The account's Cursive projects, and New project. */
const Projects = ({ account }: { account: Account }) => (
  <ProjectsPage
    appName="Cursive"
    kind="project"
    client={server}
    userId={account.id}
    mark={<Mark className="size-9" />}
    corner={switcher}
    account={accountMenu(account)}
    hrefOf={ADDRESS.of}
    onOpen={(id) => go(ADDRESS.of(id))}
    start={<FirstProject account={account} />}
    dialog={(close) => (
      <Dialog title={t("New Cursive project")} onClose={close} className="new-project">
        <div className="mt-3">
          <ProjectForm />
        </div>
      </Dialog>
    )}
  />
);

/**
 * A project at its address. One just made on the Scholarkit home gets its template's pages first;
 * only its owner can write them, and only when it has none.
 */
function ProjectAt({ id, account }: { id: string; account: Account }) {
  const start = useProjectStart(id, async ({ template }) => {
    if (!TEMPLATES.some((item) => item.id === template)) return;
    const { role } = await server.project(id);
    if (role === "owner") await fill(id, templatePages(template!));
  });
  if (start === "ready") return <OpenProject id={id} account={account} />;
  const problem = start === "filling" ? null : start.problem;
  return (
    <AppLoading
      mark={<Mark className="size-[22px]" />}
      failed={problem !== null}
      status={problem ?? t("Opening Cursive…")}
    >
      {problem !== null && (
        <button
          type="button"
          className={BUTTON}
          onClick={() => window.location.reload()}
        >
          {t("Try again")}
        </button>
      )}
    </AppLoading>
  );
}

// A store closes a moment after its screen goes, so a screen that
// comes straight back (as React does in development) keeps it.
const closing = new WeakMap<object, ReturnType<typeof setTimeout>>();

/** One project of the account, open in the editor. */
function OpenProject({ id, account }: { id: string; account: Account }) {
  // `?page=<path>` opens that page, as Waypoint's Take notes links do; the address then drops it.
  useState(() => {
    const params = new URLSearchParams(window.location.search);
    const page = params.get("page");
    if (!page) return;
    saveOpenPage(page);
    params.delete("page");
    const rest = params.toString();
    window.history.replaceState(
      null,
      "",
      window.location.pathname + (rest ? `?${rest}` : "") + window.location.hash,
    );
  });
  const store = useMemo(() => serverStore(server, id), [id]);
  const writing = useMemo(() => writingChecks(id, server.checkGrammar), [id]);
  const [info, setInfo] = useState<ServerProject | null>(null);
  const [saved, setSaved] = useState(true);
  // A team that turned publishing off hides it; sites already up stay.
  const mayPublish = info?.role === "owner" && info.policies?.publishing !== false;
  // `?publish=access` opens the Publish dialog on who can view the site, as the overview of sites
  // in the account does.
  const [publishing, setPublishing] = useState<PublishPage | null>(() =>
    new URLSearchParams(window.location.search).get("publish") === "access"
      ? "access"
      : null,
  );
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("publish")) return;
    url.searchParams.delete("publish");
    window.history.replaceState(null, "", url);
  }, []);
  // A poster's QR code opens its page on the project's site; loaded again after publishing.
  const posterSite = usePosterSite(server, id, publishing !== null);
  const sites = useSitesHost(server, id);
  const [sharing, setSharing] = useState(false);
  const presence = usePresence(store.withPresence, account.id);
  const assistant = useMemo(
    () => ({
      ...ASSISTANT,
      turn: serverTurn({ app: "cursive", project: () => id }),
      memory: memoryAt(server, "Cursive", { project: id }),
      onPlans: () => window.location.assign(accountPage("/account#plan")),
      ai: info?.policies?.ai,
    }),
    [id, info?.policies?.ai],
  );

  useEffect(() => {
    clearTimeout(closing.get(store));
    store.onSaved(() => setSaved(store.saved()));
    return () =>
      void closing.set(
        store,
        setTimeout(() => store.close(), 0),
      );
  }, [store]);

  // A switch to another interface language reloads the page once the changes are in.
  useEffect(
    () =>
      saveBeforeSwitch(
        () =>
          new Promise<void>((resolve) => {
            if (store.saved()) return resolve();
            store.onSaved(() => {
              if (store.saved()) resolve();
            });
          }),
      ),
    [store],
  );

  // The project's access, read again whenever the server lets this window in anew: after
  // the owner changed your role, the server drops the connection and it comes back.
  useEffect(() => {
    let current = true;
    const read = () =>
      server.project(id).then(
        (project) => current && setInfo(project),
        (error: unknown) => {
          // Deleted, or not shared with this account: the account's page says so.
          if (current && error instanceof ServerError && error.status === 404)
            window.location.replace(unavailablePage("cursive", id));
        },
      );
    void read();
    // Renamed, or your role changed, elsewhere.
    const stopChanges = onAccountChange(["projects"], read);
    store.onAccess(() => void read());
    return () => {
      current = false;
      stopChanges();
    };
  }, [id, store]);

  // Leaving with changes still on their way asks first.
  useEffect(() => {
    const onLeave = (event: BeforeUnloadEvent) => {
      if (!store.saved()) event.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [store]);

  const openWork = useCallback(
    (path: string) => {
      const page = workPage(id, path);
      if (page) window.open(pageAddress(page), "_blank", "noopener");
    },
    [id],
  );

  const place = useMemo(() => ({ project: id }), [id]);

  // Cursive's first real step, counted for this project's pages.
  const activation = useMemo(
    () => ({ project: id, report: () => void server.reportActivation() }),
    [id],
  );

  const status: Status | undefined =
    info && !info.writable
      ? { text: t("You can read this project. Your changes aren't saved"), warn: true }
      : saved
        ? undefined
        : { text: t("Saving…") };

  return (
    <>
      <App
        store={store}
        place={place}
        writing={writing}
        sites={sites}
        onOpenWork={info?.writable ? openWork : undefined}
        posterSite={posterSite}
        onSwitchProject={() => go(ADDRESS.list)}
        activation={activation}
        switcher={switcher}
        name={info?.name}
        onRenameProject={
          info?.role === "owner"
            ? async (name) => setInfo(await server.renameProject(id, name))
            : undefined
        }
        status={status}
        presence={presence}
        assistant={assistant}
        accountSettings={accountMenu(account, "settings")}
        onShare={info ? () => setSharing(true) : undefined}
        onPublish={mayPublish ? () => setPublishing("main") : undefined}
        actions={(ask) =>
          info && (
            <>
              {ask}
              {accountMenu(account)}
            </>
          )
        }
      />
      {sharing && info && (
        <ShareDialog
          shared="project"
          server={server}
          project={info}
          me={account}
          onLeft={() => go(ADDRESS.list)}
          openPlans={() => openUrl(accountPage("/account#plan"))}
          onClose={() => setSharing(false)}
        />
      )}
      {publishing && mayPublish && (
        <AgreementProvider
          client={server.agreements}
          name={account.name}
          openPdf={() => window.location.assign(accountPage(AGREEMENT_DRAFT_PDF))}
          // Learners sign in to the sites of Pro accounts only.
          off={account.plan !== "pro"}
        >
          <PublishDialog
            server={server}
            projectId={id}
            openUrl={openUrl}
            openAccount={() => openUrl(accountPage("/account"))}
            openPlans={() => openUrl(accountPage("/account#plan"))}
            saveFile={browserSaveFile}
            start={publishing}
            onClose={() => setPublishing(null)}
          />
        </AgreementProvider>
      )}
    </>
  );
}

/**
 * Cursive in the browser, on the Scholarkit server: the account's projects at
 * /projects, one project at /projects/<id>. Signed out, it
 * goes to the server's sign-in page and comes back.
 */
export function Web() {
  // DOIs, ISBNs, arXiv and PubMed IDs are looked up on the server, never at the source,
  // and so are papers by their title or authors.
  useEffect(() => {
    setWorkLookup((kind, id) => server.lookUpWork(kind, id));
    setPaperSearch(
      (q) => server.searchPapers(q),
      () => window.location.assign(accountPage("/account#plan")),
    );
    // The browser app needs an account: the binders are there to cite from.
    setBinderSource(
      accountBinderSource(server, (page) =>
        window.open(pageAddress(page), "_blank", "noopener"),
      ),
    );
    return () => {
      setWorkLookup(null);
      setPaperSearch(null);
      setBinderSource(null);
    };
  }, []);
  const path = useSyncExternalStore(subscribeToAddress, () => window.location.pathname);

  // One address for the list, and old links (/cursive/<id>) land on the project's new address.
  useEffect(() => {
    const better = ADDRESS.better(path);
    if (better === null) return;
    window.history.replaceState(
      null,
      "",
      better + window.location.search + window.location.hash,
    );
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, [path]);
  const [account, setAccount] = useState<Account | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const signedIn = account !== null;
  useEffect(
    () => (signedIn ? connectTasks(server.tasks(true)) : undefined),
    [signedIn],
  );

  useEffect(() => {
    server.me().then(
      (me) => {
        if (me) setAccount(me);
        else {
          window.location.assign(signInPage(window.location.href));
        }
      },
      (error: unknown) => setProblem(messageOf(error)),
    );
  }, []);

  if (!account) {
    const retry = problem && (
      <button type="button" className={BUTTON} onClick={() => window.location.reload()}>
        {t("Try again")}
      </button>
    );
    // A project opens into its layout; the list has none to show yet.
    if (ADDRESS.idIn(path)) {
      return (
        <AppLoading
          mark={<Mark className="size-[22px]" />}
          failed={Boolean(problem)}
          status={problem ?? t("Opening Cursive…")}
        >
          {retry}
        </AppLoading>
      );
    }
    return (
      <div className="grid h-full place-items-center p-6 text-center">
        <div className="flex flex-col items-center gap-3">
          <p className="text-sm text-muted-foreground" role="status">
            {problem ?? t("Opening Cursive…")}
          </p>
          {retry}
        </div>
      </div>
    );
  }

  const id = ADDRESS.idIn(path);
  return (
    <UpgradeProvider onUpgrade={(page) => window.location.assign(accountPage(page))}>
      <SupportProvider
        app="cursive"
        account={account}
        plan={account.plan}
        details={systemDetails(__APP_VERSION__, "web")}
        send={(message) => server.contactSupport(message)}
      >
        <FeedbackProvider
          app="cursive"
          account={account}
          version={__APP_VERSION__}
          send={(feedback) => server.rateExperience(feedback)}
          shouldAsk={() => server.shouldAskRating("cursive")}
        >
          {id ? (
            <ProjectAt key={id} id={id} account={account} />
          ) : (
            <>
              <Projects account={account} />
              <TaskTray app="cursive" />
            </>
          )}
        </FeedbackProvider>
      </SupportProvider>
    </UpgradeProvider>
  );
}
