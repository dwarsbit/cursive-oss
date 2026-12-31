import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Brush,
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Lock,
  Network,
  Pin,
  SearchX,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  agreementMissing,
  AgreementNotice,
  OwnDomain,
  ownDomainHint,
  type OwnDomainInfo,
  type OwnDomainState,
  useAgreement,
} from "@scholarkit/account-menu";
import { ConfirmDialog } from "@scholarkit/editor/components/ConfirmDialog";
import {
  BUTTON,
  Dialog,
  messageOf,
  PRIMARY_BUTTON,
  QUIET_BUTTON,
} from "@scholarkit/editor/components/Dialog";
import { Segmented, Switch } from "@scholarkit/settings";
import { isShown } from "@scholarkit/features";
import { LearnersDialog } from "./LearnersDialog";
import { ACCESS_KINDS, SiteAccessDialog } from "./SiteAccessDialog";
import { CustomizeSite, lookSummary } from "./CustomizeSite";
import { PlansLink, ThemeOption } from "./SiteLookParts";
import { baseOf, shortUrl, SitePlace } from "./SitePlace";
import { cn } from "@scholarkit/editor/lib/cn";
import {
  MAX_PINNED_SITES,
  type SaveFile,
  type Server,
  type SiteAccess,
  type SitePlacement,
  type SiteState,
  type SiteStyleState,
} from "@/lib/server";
import { anyPending, liveUrl, pendingChanges, pinsWith } from "@/lib/publish-rows";
import { hasNesting } from "@/lib/sites-host";
import { SITE_THEMES, siteThemeOf, type SiteTheme } from "@/lib/site-themes";
import { msg, t, tn } from "@scholarkit/i18n";

/** Where the owner's sites page shows the site. */
const PLACEMENTS: { id: SitePlacement; label: string; hint: string }[] = [
  { id: "pin", label: msg("Pin it"), hint: "" },
  {
    id: "list",
    label: msg("List it"),
    hint: msg("Shown with your other sites, newest first."),
  },
  {
    id: "off",
    label: msg("Leave it off"),
    hint: msg("It stays online at its address."),
  },
];

/** The dialog's first page, and the pages its rows open. */
export type PublishPage =
  "main" | "access" | "address" | "domain" | "theme" | "placement";
type Page = PublishPage;
/** What an address can open the dialog on: a page, or who learns on the site. */
export type PublishStart = PublishPage | "learners";

/** Whether this build has sites with a password or a list, and they may show. */
const hasAccess = __PROTECTED_SITES__ && isShown("protected-sites");

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

const ROWS = "mt-3 overflow-hidden rounded-lg border";
const ROW =
  "flex min-h-10 w-full items-center gap-2.5 border-t px-3 py-1.5 text-left text-[13px] first:border-t-0";

/**
 * Publishes the project as a site, and takes it down again. The first
 * page sums up each setting in a row; a row opens a page of its own. The
 * server makes the site from the pages it has, so `prepare` first sends
 * what the desktop app still has to send.
 */
export function PublishDialog({
  server,
  projectId,
  prepare,
  openUrl,
  openAccount,
  openPlans,
  openPage,
  saveFile,
  start = "main",
  onClose,
}: {
  server: Server;
  projectId: string;
  prepare?: () => Promise<void>;
  /** Opens an address in the browser, now or once it is known. */
  openUrl: (url: string | Promise<string>) => void;
  /** Opens the account page, where the username is changed. */
  openAccount: () => void;
  /** Opens the plans on the account page. */
  openPlans: () => void;
  /** Opens a page of the account in the browser, named by its path. */
  openPage: (path: string) => void;
  saveFile: SaveFile;
  /** The part to open on, once it is there; the first page when it isn't. */
  start?: PublishStart;
  onClose: () => void;
}) {
  const [state, setState] = useState<SiteState | null>(null);
  const [slug, setSlug] = useState("");
  const [theme, setTheme] = useState<SiteTheme>("default");
  const [map, setMap] = useState(false);
  const [placement, setPlacement] = useState<SitePlacement>("list");
  const [noindex, setNoindex] = useState(false);
  const [parent, setParent] = useState<string | null>(null);
  const [unpublishing, setUnpublishing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [learners, setLearners] = useState(start === "learners");
  /** Learners can sign in once there is a processor agreement. */
  const missing = agreementMissing(useAgreement().standing);
  const [look, setLook] = useState<SiteStyleState | null>(null);
  const [domains, setDomains] = useState<OwnDomainState | null>(null);
  const domainClient = useMemo(() => server.siteDomain(projectId), [server, projectId]);
  const [access, setAccess] = useState<SiteAccess | null>(null);
  const [customizing, setCustomizing] = useState(false);
  const savedLook = useCallback((state: SiteStyleState) => setLook(state), []);
  const [page, setPage] = useState<Page>(start === "learners" ? "main" : start);
  // The row a page was opened from, which takes the focus back.
  const [from, setFrom] = useState<Page | null>(null);

  useEffect(() => {
    let current = true;
    server.site(projectId).then(
      (loaded) => {
        if (!current) return;
        setState(loaded);
        setSlug(loaded.site?.slug ?? loaded.suggestedSlug);
        // A theme kept from an earlier plan can't be picked again: the next publish gives the default one.
        const kept = siteThemeOf(loaded.site?.theme);
        setTheme(!loaded.themes || loaded.themes.includes(kept) ? kept : "default");
        setMap(loaded.site?.map ?? false);
        setPlacement(loaded.site?.placement ?? "list");
        setNoindex(loaded.site?.noindex ?? false);
        setParent(loaded.site?.parent ?? null);
      },
      (error: unknown) => current && setProblem(messageOf(error)),
    );
    // A server from before site looks has none: the dialog keeps its theme picker alone.
    server.siteStyle(projectId).then(
      (loaded) => current && setLook(loaded),
      () => undefined,
    );
    // Hidden, or a server from before closed sites: the row stays away.
    if (hasAccess)
      server.siteAccess(projectId).then(
        (loaded) => current && setAccess(loaded),
        () => undefined,
      );
    return () => {
      current = false;
    };
  }, [server, projectId]);

  const site = state?.site ?? null;
  const published = site !== null;
  const nesting = hasNesting ? state?.nesting : undefined;

  // The Own domain row sums up the domain; a server from before own domains has none.
  useEffect(() => {
    if (!published) return;
    let current = true;
    domainClient.get().then(
      (loaded) => current && setDomains(loaded),
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [domainClient, published]);
  const domain = domains?.domain ?? null;
  const setDomain = useCallback(
    (info: OwnDomainInfo | null) =>
      setDomains((known) => (known ? { ...known, domain: info } : known)),
    [],
  );

  // A page puts the focus on its back arrow; back on the first page, the row it came from has it.
  useEffect(() => {
    const target =
      page === "main"
        ? from && document.querySelector<HTMLElement>(`[data-publish-row="${from}"]`)
        : document.querySelector<HTMLElement>("dialog[open] [data-dialog-back]");
    target?.focus();
  }, [page, from]);
  const open = (next: Page) => {
    setFrom(next);
    setPage(next);
  };
  const back = () => setPage("main");

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const publish = () =>
    run(async () => {
      await prepare?.();
      const site = await server.publish(
        projectId,
        slug.trim().toLowerCase(),
        theme,
        map,
        state?.pinned === undefined ? undefined : placement,
        noindex,
        nesting && parent,
      );
      // The first publish saves the username the dialog proposed.
      setState((known) => known && { ...known, site, usernameSaved: true });
      if (site.placement) setPlacement(site.placement);
      setSlug(site.slug);
      setParent(site.parent ?? null);
      setPage("main");
    });

  const unpublish = () =>
    run(async () => {
      await server.unpublish(projectId);
      setParent(null);
      setState(
        (known) =>
          known && {
            ...known,
            site: null,
            // The sites below went back to the sites page.
            ...(known.nesting
              ? { nesting: { above: [], below: 0, front: false } }
              : {}),
          },
      );
      // What it can go below may be another list now.
      server.site(projectId).then(setState, () => undefined);
      setDomains(null);
    });

  const allowed = (id: SiteTheme) => !state?.themes || state.themes.includes(id);
  const siteTheme = site ? siteThemeOf(site.theme) : null;
  const keptName =
    siteTheme && !allowed(siteTheme)
      ? SITE_THEMES.find((option) => option.id === siteTheme)?.name
      : undefined;

  /** What the address starts with, where the site goes now. */
  const base = baseOf(nesting, parent, state?.baseUrl ?? "");
  const above = nesting?.above.find((one) => one.projectId === parent);
  const siteAddress = site ? shortUrl(site.url) : shortUrl(`${base}${slug}`);
  const themeName = SITE_THEMES.find((option) => option.id === theme)?.name ?? "";
  const accessKind = access?.kind ?? (site?.closed ? null : "open");
  const pending = pendingChanges(site, {
    slug,
    theme,
    map,
    placement,
    // Always on for a closed site, so there is nothing to publish again for.
    noindex: accessKind === "open" ? noindex : (site?.noindex ?? false),
    parent: nesting ? parent : (site?.parent ?? null),
  });
  const ownerPage = shortUrl(state?.ownerPageUrl ?? state?.baseUrl ?? "");
  const pinsFull =
    state?.pinned !== undefined &&
    site?.placement !== "pin" &&
    state.pinned >= MAX_PINNED_SITES;

  if (customizing && look && state) {
    return (
      <CustomizeSite
        server={server}
        projectId={projectId}
        address={siteAddress}
        initial={look}
        theme={theme}
        allowedTheme={allowed}
        siteTheme={siteTheme}
        keptThemeName={keptName}
        setTheme={setTheme}
        published={published}
        busy={busy}
        publishProblem={problem}
        onPublish={publish}
        onSaved={savedLook}
        openPlans={openPlans}
        onBack={() => setCustomizing(false)}
        onClose={onClose}
      />
    );
  }

  if (access && page === "access") {
    return (
      <SiteAccessDialog
        server={server}
        projectId={projectId}
        initial={access}
        url={site && liveUrl(site, domain)}
        openPlans={openPlans}
        openPage={openPage}
        below={nesting?.front ? "all" : (nesting?.below ?? 0)}
        onChange={setAccess}
        onBack={back}
        onClose={onClose}
      />
    );
  }

  if (learners) {
    return (
      <LearnersDialog
        server={server}
        projectId={projectId}
        saveFile={saveFile}
        courses={access?.courses ?? []}
        openPage={openPage}
        onClose={() => setLearners(false)}
      />
    );
  }

  // The address field: on the first page before the first publish, on its own page after.
  const addressField = state && (
    <>
      {nesting && (
        <SitePlace
          nesting={nesting}
          parent={parent}
          onChange={setParent}
          baseUrl={state.baseUrl}
          slug={slug}
        />
      )}
      {/* On its own page the title names the field already. */}
      <label
        htmlFor="site-slug"
        className={cn(
          "text-xs font-medium",
          site && !nesting?.above.length && "sr-only",
        )}
      >
        {t("Address")}
      </label>
      <div className="mt-1 flex h-8 items-center rounded-md border bg-background text-[13px] focus-within:border-ring">
        <span className="truncate pl-2 text-muted-foreground">{base}</span>
        <input
          id="site-slug"
          value={slug}
          onChange={(event) => setSlug(event.target.value)}
          spellCheck={false}
          autoCapitalize="none"
          className="h-full min-w-24 flex-1 bg-transparent pr-2 outline-none"
        />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {ownDomainHint(domain) ?? t("3 to 40 lowercase letters, digits and hyphens.")}
      </p>
      {above?.paths.includes(slug.trim().toLowerCase()) && (
        <p className="mt-1 text-xs text-muted-foreground">
          {t(
            "{title} has a page at this address. The site gets it, and publishing {title} again gives that page another one.",
            { title: above.title },
          )}
        </p>
      )}
      {state.username && !above && (
        <p className="mt-1 text-xs text-muted-foreground">
          {state.usernameSaved
            ? t("Your sites are listed on {page}.", { page: ownerPage })
            : t(
                "We made the username @{username} from your name. Your sites will be listed on {page}.",
                { username: state.username, page: ownerPage },
              )}{" "}
          <button
            type="button"
            className="font-medium text-foreground underline underline-offset-2"
            onClick={openAccount}
          >
            {t("Change username")}
          </button>
        </p>
      )}
    </>
  );

  // A page of its own ends in Done: what it changes waits for Publish again, like the rest.
  // Enter in its fields is Done too, except on a page whose part has a form of its own.
  const subpage = (
    title: string,
    body: ReactNode,
    note?: ReactNode,
    ownForm = false,
  ) => {
    const content = (
      <>
        {body}
        {note}
        <div className="mt-4 flex justify-end">
          <button
            type={ownForm ? "button" : "submit"}
            className={BUTTON}
            onClick={ownForm ? back : undefined}
          >
            {t("Done")}
          </button>
        </div>
      </>
    );
    return (
      <Dialog title={title} onClose={onClose} onBack={back} className="publish-dialog">
        {ownForm ? (
          <div className="mt-3">{content}</div>
        ) : (
          <form
            className="mt-3"
            onSubmit={(event) => {
              event.preventDefault();
              back();
            }}
          >
            {content}
          </form>
        )}
      </Dialog>
    );
  };

  const againNote = (show: boolean, text: string) =>
    show && <p className="mt-2 text-xs text-muted-foreground">{text}</p>;

  if (state && page === "address") {
    return subpage(
      t("Address"),
      addressField,
      againNote(
        pending.address,
        t(
          "Publish again to move the site to this address. The old address sends visitors here.",
        ),
      ),
    );
  }

  if (state && site && page === "domain") {
    return subpage(
      t("Your own domain"),
      <OwnDomain
        client={domainClient}
        kind="site"
        oldAddress={shortUrl(
          `${baseOf(nesting, site.parent ?? null, state.baseUrl)}${nesting?.front ? "" : site.slug}`,
        )}
        openPlans={openPlans}
        onChange={setDomain}
        bare
      />,
      undefined,
      true,
    );
  }

  if (state && page === "theme") {
    return subpage(
      t("Theme"),
      <div
        className="grid grid-cols-3 gap-1.5"
        role="radiogroup"
        aria-label={t("Theme")}
      >
        {SITE_THEMES.map((option) => (
          <ThemeOption
            key={option.id}
            theme={option}
            checked={theme === option.id}
            locked={!allowed(option.id)}
            current={siteTheme === option.id}
            onPick={() => setTheme(option.id)}
          />
        ))}
      </div>,
      keptName ? (
        <p className="mt-2 text-xs text-muted-foreground">
          {t(
            "The site keeps the {theme} theme until you publish again. On Free, publishing again gives it the Cursive theme.",
            { theme: keptName },
          )}{" "}
          <PlansLink onClick={openPlans} />
        </p>
      ) : (
        <>
          {againNote(pending.look, t("Publish again to give the site this theme."))}
          {SITE_THEMES.some((option) => !allowed(option.id)) && (
            <p className="mt-2 text-xs text-muted-foreground">
              {t("Plus and Pro have every theme.")} <PlansLink onClick={openPlans} />
            </p>
          )}
        </>
      ),
    );
  }

  if (state && state.pinned !== undefined && page === "placement") {
    const hint =
      placement === "pin"
        ? t("Shown first, as a card. You have {count} of {max} pins.", {
            count: pinsWith(state.pinned, placement),
            max: MAX_PINNED_SITES,
          })
        : t(PLACEMENTS.find((option) => option.id === placement)?.hint ?? "");
    return subpage(
      t("On your sites page"),
      <div className="publish-placement">
        <p className="mb-2 text-[13px] text-muted-foreground">{ownerPage}</p>
        <Segmented
          value={placement}
          onChange={setPlacement}
          label={t("On your sites page")}
          options={PLACEMENTS.map((option) => ({
            value: option.id,
            label: t(option.label),
            disabled: option.id === "pin" && pinsFull,
          }))}
        />
        <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
        {pinsFull && (
          <p className="mt-1 text-xs text-muted-foreground">
            {t("You have pinned {max} sites. Unpin one on your account page first.", {
              max: MAX_PINNED_SITES,
            })}
          </p>
        )}
      </div>,
      againNote(pending.placement, t("Publish again to change this.")),
    );
  }

  // A closed site opens without its gate for the people in the project.
  const openSite = () => {
    if (!site) return;
    if (accessKind === "open") return openUrl(liveUrl(site, domain));
    const url = server.openSite(projectId);
    url.catch((error: unknown) => setProblem(messageOf(error)));
    openUrl(url);
  };

  const accent = (look?.allowed.look && look.style.accent) || "#9a4a1c";
  const placementName = t(
    PLACEMENTS.find((option) => option.id === placement)?.label ?? "",
  );
  const domainValue = domain ? (
    <>
      <span className="truncate">{domain.domain}</span>
      <DomainPill info={domain} />
    </>
  ) : domains?.limit === 0 ? (
    <span className="rounded-full bg-tint-soft px-1.5 text-2xs leading-[18px] font-medium text-tint-foreground">
      {t("Pro")}
    </span>
  ) : (
    t("None")
  );

  if (unpublishing && nesting)
    return (
      <ConfirmDialog
        title={t("Unpublish this site?")}
        body={
          nesting.front
            ? t(
                "Your sites page shows the list of your sites again. Your other sites stay online.",
              )
            : tn(
                nesting.below,
                "The site below it stays online and moves back to your sites page. Its old address sends visitors there.",
                "The {count} sites below it stay online and move back to your sites page. Their old addresses send visitors there.",
              )
        }
        confirmLabel={t("Unpublish")}
        onConfirm={() => {
          setUnpublishing(false);
          void unpublish();
        }}
        onCancel={() => setUnpublishing(false)}
      />
    );

  return (
    <Dialog
      title={t("Publish this project")}
      onClose={onClose}
      className="publish-dialog"
    >
      {site ? (
        <StatusStrip
          url={liveUrl(site, domain)}
          meta={tn(
            site.pages,
            "Published {day} · {count} page",
            "Published {day} · {count} pages",
            {
              day: day(site.publishedAt),
            },
          )}
          closed={accessKind !== "open"}
          onOpen={openSite}
        />
      ) : (
        <p className="mt-1.5 text-[13px] text-muted-foreground">
          {accessKind === "password"
            ? t("Only people with the password can view the site.")
            : accessKind === "list"
              ? t("Only people on your list can view the site.")
              : t("Anyone with the address can read the site.")}
        </p>
      )}

      {!state && !problem && (
        <p className="mt-3 text-[13px] text-muted-foreground" role="status">
          {t("Loading…")}
        </p>
      )}

      {state && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void publish();
          }}
        >
          {!site && <div className="mt-3">{addressField}</div>}

          <div className={ROWS}>
            {access && (
              <Row
                id="access"
                icon={Lock}
                label={t("Who can view")}
                onOpen={() => open("access")}
              >
                <span className="truncate">
                  {t(ACCESS_KINDS.find(({ id }) => id === access.kind)?.label ?? "")}
                </span>
              </Row>
            )}
            {site && (
              <Row
                id="address"
                icon={Link2}
                label={t("Address")}
                changed={pending.address}
                onOpen={() => open("address")}
              >
                <span className="truncate">
                  {above
                    ? t("Below {title}", { title: above.title })
                    : shortUrl(nesting?.front ? base : `${base}${slug}`)}
                </span>
              </Row>
            )}
            {site && domains?.available !== false && (
              <Row
                id="domain"
                icon={Globe}
                label={t("Own domain")}
                onOpen={() => open("domain")}
              >
                {domainValue}
              </Row>
            )}
            <Row
              id="theme"
              icon={Brush}
              label={t("Look")}
              changed={pending.look}
              onOpen={look ? () => setCustomizing(true) : () => open("theme")}
            >
              <span
                aria-hidden="true"
                className="size-2.5 flex-none rounded-[3px]"
                style={{ background: accent }}
              />
              <span className="truncate">
                {look
                  ? [
                      t("{theme} theme", { theme: themeName }),
                      lookSummary(look.style, look.allowed),
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : t("{theme} theme", { theme: themeName })}
              </span>
            </Row>
            {state.pinned !== undefined && !above && !nesting?.front && (
              <Row
                id="placement"
                icon={Pin}
                label={t("Sites page")}
                changed={pending.placement}
                onOpen={() => open("placement")}
              >
                <span className="truncate">
                  {placement === "pin"
                    ? t("{placement}, {count} of {max} pins", {
                        placement: placementName,
                        count: pinsWith(state.pinned, placement),
                        max: MAX_PINNED_SITES,
                      })
                    : placementName}
                </span>
              </Row>
            )}
            <div className={ROW}>
              <Network className="size-4 flex-none text-muted-foreground" aria-hidden />
              <span className="w-24 flex-none font-medium">{t("Map page")}</span>
              <span className="min-w-0 flex-1 truncate text-muted-foreground">
                {t("Shows how your pages link")}
              </span>
              {pending.map && <ChangedPill />}
              <Switch checked={map} onChange={setMap} label={t("Add a map")} />
            </div>
            {/* A server from before this setting says nothing about it. */}
            {(!site || site.noindex !== undefined) && (
              <div className={ROW}>
                <SearchX
                  className="size-4 flex-none text-muted-foreground"
                  aria-hidden
                />
                <span className="w-24 flex-none font-medium">{t("Do not index")}</span>
                <span className="min-w-0 flex-1 truncate text-muted-foreground">
                  {accessKind !== "open"
                    ? t("Always on when protected")
                    : noindex
                      ? t("Search engines skip the site")
                      : t("Search engines can find it")}
                </span>
                {pending.noindex && <ChangedPill />}
                <Switch
                  checked={noindex || accessKind !== "open"}
                  onChange={setNoindex}
                  disabled={accessKind !== "open"}
                  label={t("Do not index")}
                />
              </div>
            )}
          </div>

          {site && (
            <div className={ROWS}>
              <Row
                id="learners"
                icon={Users}
                label={t("Learners")}
                onOpen={() => setLearners(true)}
              >
                <span className="truncate">
                  {missing
                    ? t("Can't sign in yet")
                    : t("Who signed in, and what they handed in")}
                </span>
              </Row>
            </div>
          )}
          {site && missing && (
            <div className="mt-3">
              <AgreementNotice about="learners" />
            </div>
          )}

          {keptName ? (
            <p className="mt-2 text-xs text-muted-foreground">
              {t(
                "The site keeps the {theme} theme until you publish again. On Free, publishing again gives it the Cursive theme.",
                { theme: keptName },
              )}{" "}
              <PlansLink onClick={openPlans} />
            </p>
          ) : (
            anyPending(pending) && (
              <p className="mt-2 text-xs text-muted-foreground">
                {t("Publish again to apply what you changed.")}
              </p>
            )
          )}
        </form>
      )}

      {problem && (
        <p className="mt-3 text-[13px] text-destructive" role="alert">
          {problem}
        </p>
      )}

      <div className="-mx-4 mt-4 -mb-4 flex items-center gap-2 border-t px-4 py-3">
        {site && (
          <button
            type="button"
            className={cn(
              QUIET_BUTTON,
              "-ml-3 text-destructive hover:text-destructive",
            )}
            disabled={busy}
            onClick={() =>
              nesting && (nesting.below > 0 || nesting.front)
                ? setUnpublishing(true)
                : void unpublish()
            }
          >
            {t("Unpublish")}
          </button>
        )}
        <span className="flex-1" />
        <button type="button" className={BUTTON} onClick={onClose}>
          {t("Cancel")}
        </button>
        <button
          type="button"
          className={cn(PRIMARY_BUTTON, "shrink-0 whitespace-nowrap")}
          disabled={busy || !state || slug.trim() === ""}
          onClick={() => void publish()}
        >
          {busy ? t("Working…") : site ? t("Publish again") : t("Publish")}
        </button>
      </div>
    </Dialog>
  );
}

/** One setting on the first page: its name, what it is now, and the page it opens. */
function Row({
  id,
  icon: Icon,
  label,
  changed = false,
  onOpen,
  children,
}: {
  id: string;
  icon: LucideIcon;
  label: string;
  changed?: boolean;
  onOpen: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      data-publish-row={id}
      className={cn(
        ROW,
        "hover:bg-muted focus-visible:bg-muted focus-visible:outline-none",
      )}
      onClick={onOpen}
    >
      <Icon className="size-4 flex-none text-muted-foreground" aria-hidden />
      <span className="w-24 flex-none font-medium">{label}</span>
      <span className="flex min-w-0 flex-1 items-center gap-1.5 text-muted-foreground">
        {children}
      </span>
      {changed && <ChangedPill />}
      <ChevronRight className="size-3.5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

function ChangedPill() {
  return (
    <span
      className="flex-none rounded-full bg-tint-soft px-1.5 text-2xs leading-[18px] font-medium text-tint-foreground"
      title={t("Publish again to apply this.")}
    >
      {t("Changed")}
    </span>
  );
}

function DomainPill({ info }: { info: OwnDomainInfo }) {
  const [label, tone] =
    info.status === "live"
      ? [t("Live"), "bg-success/12 text-success"]
      : info.status === "pending"
        ? [t("Setting up"), "bg-warning/12 text-warning"]
        : info.status === "broken"
          ? [t("Not reachable"), "bg-destructive/10 text-destructive"]
          : [t("Paused"), "bg-muted text-muted-foreground"];
  return (
    <span
      className={cn(
        "flex-none rounded-full px-1.5 text-2xs leading-[18px] font-medium",
        tone,
      )}
    >
      {label}
    </span>
  );
}

/** The published site: where it is, when it was published, and buttons to copy and open it. */
function StatusStrip({
  url,
  meta,
  closed,
  onOpen,
}: {
  url: string;
  meta: string;
  /** The site has a password or a list of people. */
  closed: boolean;
  onOpen: () => void;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);
  const iconButton =
    "grid size-7 flex-none place-items-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground";
  return (
    <div className="mt-3 flex items-center gap-2 rounded-lg bg-muted py-1.5 pr-1.5 pl-3 text-[13px]">
      {closed ? (
        <Lock className="size-3.5 flex-none text-success" aria-hidden />
      ) : (
        <span
          className="size-1.5 flex-none rounded-full bg-success"
          aria-hidden="true"
        />
      )}
      <span className="min-w-0 flex-1 truncate">
        <button type="button" className="font-medium hover:underline" onClick={onOpen}>
          {shortUrl(url)}
        </button>{" "}
        <span className="text-xs text-muted-foreground">· {meta}</span>
      </span>
      <button
        type="button"
        className={iconButton}
        aria-label={copied ? t("Copied") : t("Copy address")}
        title={copied ? t("Copied") : t("Copy address")}
        onClick={() =>
          void navigator.clipboard.writeText(url).then(
            () => setCopied(true),
            () => undefined,
          )
        }
      >
        {copied ? (
          <Check className="size-3.5" aria-hidden />
        ) : (
          <Copy className="size-3.5" aria-hidden />
        )}
      </button>
      <button
        type="button"
        className={iconButton}
        aria-label={t("Open site")}
        title={t("Open site")}
        onClick={onOpen}
      >
        <ExternalLink className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}
