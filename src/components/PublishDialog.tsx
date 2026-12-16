import { useCallback, useEffect, useMemo, useState } from "react";
import { Brush } from "lucide-react";
import { OwnDomain, ownDomainHint, type OwnDomainInfo } from "@scholarkit/account-menu";
import {
  BUTTON,
  Dialog,
  messageOf,
  PRIMARY_BUTTON,
  QUIET_BUTTON,
} from "@scholarkit/editor/components/Dialog";
import { LearnersDialog } from "./LearnersDialog";
import { CustomizeSite, lookSummary } from "./CustomizeSite";
import { PlansLink, ThemeOption } from "./SiteLookParts";
import { cn } from "@scholarkit/editor/lib/cn";
import {
  MAX_PINNED_SITES,
  type SaveFile,
  type Server,
  type SitePlacement,
  type SiteState,
  type SiteStyleState,
} from "@/lib/server";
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
    hint: msg("Only people with the address find it."),
  },
];

/** An address as people say it: without the scheme. */
const shortUrl = (url: string) => url.replace(/^https?:\/\//, "");

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

/**
 * Publishes the project as a site, and takes it down again. The server
 * makes the site from the pages it has, so `prepare` first sends what
 * the desktop app still has to send.
 */
export function PublishDialog({
  server,
  projectId,
  prepare,
  openUrl,
  openAccount,
  openPlans,
  saveFile,
  onClose,
}: {
  server: Server;
  projectId: string;
  prepare?: () => Promise<void>;
  openUrl: (url: string) => void;
  /** Opens the account page, where the username is changed. */
  openAccount: () => void;
  /** Opens the plans on the account page. */
  openPlans: () => void;
  saveFile: SaveFile;
  onClose: () => void;
}) {
  const [state, setState] = useState<SiteState | null>(null);
  const [slug, setSlug] = useState("");
  const [theme, setTheme] = useState<SiteTheme>("default");
  const [map, setMap] = useState(false);
  const [placement, setPlacement] = useState<SitePlacement>("list");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [learners, setLearners] = useState(false);
  const [look, setLook] = useState<SiteStyleState | null>(null);
  const [domain, setDomain] = useState<OwnDomainInfo | null>(null);
  const domainClient = useMemo(() => server.siteDomain(projectId), [server, projectId]);
  const [customizing, setCustomizing] = useState(false);
  const savedLook = useCallback((state: SiteStyleState) => setLook(state), []);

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
      },
      (error: unknown) => current && setProblem(messageOf(error)),
    );
    // A server from before site looks has none: the dialog keeps its theme picker alone.
    server.siteStyle(projectId).then(
      (loaded) => current && setLook(loaded),
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [server, projectId]);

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
      );
      // The first publish saves the username the dialog proposed.
      setState((known) => known && { ...known, site, usernameSaved: true });
      if (site.placement) setPlacement(site.placement);
      setSlug(site.slug);
    });

  const unpublish = () =>
    run(async () => {
      await server.unpublish(projectId);
      setState((known) => known && { ...known, site: null });
    });

  const site = state?.site ?? null;
  const allowed = (id: SiteTheme) => !state?.themes || state.themes.includes(id);
  const siteTheme = site ? siteThemeOf(site.theme) : null;
  const keptName =
    siteTheme && !allowed(siteTheme)
      ? SITE_THEMES.find((option) => option.id === siteTheme)?.name
      : undefined;

  const siteAddress = site
    ? shortUrl(site.url)
    : shortUrl(`${state?.baseUrl ?? ""}${slug}`);
  const themeName = SITE_THEMES.find((option) => option.id === theme)?.name ?? "";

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
        published={site !== null}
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

  if (learners) {
    return (
      <LearnersDialog
        server={server}
        projectId={projectId}
        saveFile={saveFile}
        onClose={() => setLearners(false)}
      />
    );
  }

  return (
    <Dialog title={t("Publish this project")} onClose={onClose}>
      <p className="mt-1.5 text-[13px] text-muted-foreground">
        {t("Anyone with the address can read the site.")}
      </p>

      {state && (
        <form
          className="mt-3"
          onSubmit={(event) => {
            event.preventDefault();
            void publish();
          }}
        >
          <label htmlFor="site-slug" className="text-xs font-medium">
            {t("Address")}
          </label>
          <div className="mt-1 flex h-8 items-center rounded-md border bg-background text-[13px] focus-within:border-ring">
            <span className="truncate pl-2 text-muted-foreground">{state.baseUrl}</span>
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
            {ownDomainHint(domain) ??
              t("3 to 40 lowercase letters, digits and hyphens.")}
          </p>
          {state.username && (
            <p className="mt-1 text-xs text-muted-foreground">
              {state.usernameSaved
                ? t("Your sites are listed on {page}.", {
                    page: shortUrl(state.ownerPageUrl ?? state.baseUrl),
                  })
                : t(
                    "We made the username @{username} from your name. Your sites will be listed on {page}.",
                    {
                      username: state.username,
                      page: shortUrl(state.ownerPageUrl ?? state.baseUrl),
                    },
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

          {site && (
            <OwnDomain
              client={domainClient}
              kind="site"
              oldAddress={shortUrl(`${state.baseUrl}${site.slug}`)}
              openPlans={openPlans}
              onChange={setDomain}
            />
          )}

          {look ? (
            <div className="mt-3">
              <div className="text-xs font-medium">{t("Look")}</div>
              <div className="mt-1 flex items-center gap-3 rounded-md border p-2">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-14 flex-none flex-col gap-1 rounded-sm border bg-background p-1"
                >
                  <span className="flex items-center gap-0.5">
                    <span
                      className="size-1.5 rounded-[1px]"
                      style={{
                        background:
                          (look.allowed.look && look.style.accent) || "#9a4a1c",
                      }}
                    />
                    <span className="h-0.5 w-4 bg-foreground/70" />
                  </span>
                  <span className="h-1 w-8 bg-foreground/80" />
                  <span className="h-0.5 w-10 bg-foreground/25" />
                  <span
                    className="mt-auto h-1 w-4 rounded-full"
                    style={{
                      background: (look.allowed.look && look.style.accent) || "#9a4a1c",
                    }}
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium">
                    {t("{theme} theme", { theme: themeName })}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {lookSummary(look.style, look.allowed) ||
                      (look.allowed.brand
                        ? t("Your name, logo, header and footer")
                        : t("Your own name and logo come with Plus"))}
                  </span>
                </span>
                <button
                  type="button"
                  className={cn(BUTTON, "inline-flex flex-none items-center gap-1.5")}
                  onClick={() => setCustomizing(true)}
                >
                  <Brush className="size-3.5" aria-hidden />
                  {t("Customize site")}
                </button>
              </div>
              {keptName ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  {t(
                    "The site keeps the {theme} theme until you publish again. On Free, publishing again gives it the Cursive theme.",
                    { theme: keptName },
                  )}{" "}
                  <PlansLink onClick={openPlans} />
                </p>
              ) : (
                site &&
                siteTheme !== theme && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("Publish again to give the site this theme.")}
                  </p>
                )
              )}
            </div>
          ) : (
            <fieldset className="mt-3">
              <legend className="text-xs font-medium">{t("Theme")}</legend>
              <div className="mt-1 grid grid-cols-3 gap-1.5">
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
              </div>
              {keptName ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  {t(
                    "The site keeps the {theme} theme until you publish again. On Free, publishing again gives it the Cursive theme.",
                    { theme: keptName },
                  )}{" "}
                  <PlansLink onClick={openPlans} />
                </p>
              ) : (
                site &&
                siteTheme !== theme && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("Publish again to give the site this theme.")}
                  </p>
                )
              )}
              {!keptName && SITE_THEMES.some((option) => !allowed(option.id)) && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("Plus and Pro have every theme.")}{" "}
                  <PlansLink onClick={openPlans} />
                </p>
              )}
            </fieldset>
          )}

          {state.pinned !== undefined && (
            <fieldset className="mt-3">
              <legend className="text-xs font-medium">
                {t("On your sites page, {page}", {
                  page: shortUrl(state.ownerPageUrl ?? state.baseUrl),
                })}
              </legend>
              <div className="mt-1 grid gap-0.5 rounded-md border p-1">
                {PLACEMENTS.map((option) => {
                  const full =
                    option.id === "pin" &&
                    site?.placement !== "pin" &&
                    state.pinned! >= MAX_PINNED_SITES;
                  return (
                    <label
                      key={option.id}
                      className={cn(
                        "flex items-start gap-2 rounded-sm px-2 py-1.5 text-[13px]",
                        placement === option.id && "bg-primary/5",
                        full ? "opacity-60" : "cursor-pointer",
                      )}
                    >
                      <input
                        type="radio"
                        name="placement"
                        className="mt-0.5 accent-[var(--primary)]"
                        checked={placement === option.id}
                        disabled={full}
                        onChange={() => setPlacement(option.id)}
                      />
                      <span>
                        <span className="block">{t(option.label)}</span>
                        <span className="block text-xs text-muted-foreground">
                          {option.id === "pin"
                            ? full
                              ? t(
                                  "You have pinned {max} sites. Unpin one on your account page first.",
                                  { max: MAX_PINNED_SITES },
                                )
                              : t(
                                  "Shown first, as a card. You have {count} of {max} pins.",
                                  {
                                    count:
                                      state.pinned! + (placement === "pin" ? 1 : 0),
                                    max: MAX_PINNED_SITES,
                                  },
                                )
                            : t(option.hint)}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
              {site && site.placement && site.placement !== placement && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("Publish again to change this.")}
                </p>
              )}
            </fieldset>
          )}

          <label className="mt-3 flex items-start gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={map}
              onChange={(event) => setMap(event.target.checked)}
              className="mt-0.5 size-3.5 accent-primary"
            />
            <span>
              <span className="text-xs font-medium">{t("Add a map")}</span>
              <span className="block text-xs text-muted-foreground">
                {t(
                  "A Map page shows how your pages link to each other and which works they cite.",
                )}
                {site && (site.map ?? false) !== map
                  ? ` ${t("Publish again to change it.")}`
                  : ""}
              </span>
            </span>
          </label>
        </form>
      )}

      {site && (
        <p className="mt-3 text-[13px]">
          <button
            type="button"
            className="font-medium text-primary underline underline-offset-2"
            onClick={() => openUrl(site.url)}
          >
            {shortUrl(site.url)}
          </button>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {tn(
              site.pages,
              "Published {day} · {count} page",
              "Published {day} · {count} pages",
              {
                day: day(site.publishedAt),
              },
            )}
          </span>
        </p>
      )}

      {!state && !problem && (
        <p className="mt-3 text-[13px] text-muted-foreground" role="status">
          {t("Loading…")}
        </p>
      )}
      {problem && (
        <p className="mt-3 text-[13px] text-destructive" role="alert">
          {problem}
        </p>
      )}

      <div className="mt-4 flex gap-2">
        {site && (
          <button
            type="button"
            className={QUIET_BUTTON}
            disabled={busy}
            onClick={() => void unpublish()}
          >
            {t("Unpublish")}
          </button>
        )}
        {site && (
          <button
            type="button"
            className={QUIET_BUTTON}
            title={t(
              "Readers who signed in to your tutorial, and the work they handed in",
            )}
            onClick={() => setLearners(true)}
          >
            {t("Learners")}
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
