import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Eye,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Monitor,
  Moon,
  Palette,
  PanelBottom,
  PanelTop,
  Plus,
  Smartphone,
  Sun,
  Trash2,
  Type,
  X,
} from "lucide-react";
import {
  BUTTON,
  messageOf,
  PRIMARY_BUTTON,
  QUIET_BUTTON,
} from "@scholarkit/editor/components/Dialog";
import { Select } from "@scholarkit/editor/components/Select";
import { cn } from "@scholarkit/editor/lib/cn";
import { Segmented, Switch } from "@scholarkit/settings";
import { t, tn } from "@scholarkit/i18n";
import type {
  Server,
  SiteFont,
  SiteHeaderLink,
  SiteStyle,
  SiteStyleFile,
  SiteStyleState,
} from "@/lib/server";
import { SITE_THEMES, type SiteTheme } from "@/lib/site-themes";
import {
  contrastWithWhite,
  iconFromLogo,
  sha256Hex,
  shareCard,
} from "@/lib/site-images";
import { brandOffer, lookOffer, PlansLink, ThemeOption } from "./SiteLookParts";

/** The typefaces a site can take, by kind. */
export const SITE_FONT_CHOICES: Array<{ id: SiteFont; name: string; serif: boolean }> =
  [
    { id: "source-serif-4", name: "Source Serif 4", serif: true },
    { id: "literata", name: "Literata", serif: true },
    { id: "newsreader", name: "Newsreader", serif: true },
    { id: "inter", name: "Inter", serif: false },
    { id: "ibm-plex-sans", name: "IBM Plex Sans", serif: false },
    { id: "atkinson-hyperlegible", name: "Atkinson Hyperlegible", serif: false },
    { id: "dm-sans", name: "DM Sans", serif: false },
  ];

/** A few accent colors to start from: Cursive's rust first. */
const SWATCHES: Array<{ hex: string; name: () => string }> = [
  { hex: "#9a4a1c", name: () => t("Rust") },
  { hex: "#1f6b52", name: () => t("Green") },
  { hex: "#0f5b62", name: () => t("Petrol") },
  { hex: "#2b4aa0", name: () => t("Blue") },
  { hex: "#623e64", name: () => t("Plum") },
  { hex: "#a3213a", name: () => t("Red") },
  { hex: "#1c1a1d", name: () => t("Ink") },
];

const MAX_LINKS = 6;
const MAX_LOGO_BYTES = 1_000_000;
const LOGO_TYPES = ["image/svg+xml", "image/png", "image/jpeg", "image/webp"];
/** The names the pictures the app makes go by, so it knows them from the owner's own. */
const ICON_NAME = "tab-icon.png";
const CARD_NAME = "share-card.png";

const fontName = (id: SiteFont | null | undefined) =>
  SITE_FONT_CHOICES.find((font) => font.id === id)?.name;
const colorName = (hex: string | null | undefined) =>
  hex
    ? (SWATCHES.find((swatch) => swatch.hex === hex)?.name() ?? hex.toUpperCase())
    : null;

/** One line on what the look changes, for the Publish dialog's Look row and the sections. */
export function lookSummary(
  style: SiteStyle,
  allowed: SiteStyleState["allowed"],
): string {
  const parts: string[] = [];
  if (allowed.brand) {
    if (style.logo) parts.push(t("Your logo"));
    else if (style.name) parts.push(t("Your name"));
  }
  if (allowed.look) {
    const color = colorName(style.accent);
    if (color) parts.push(color);
    const fonts = [fontName(style.headingFont), fontName(style.textFont)].filter(
      Boolean,
    );
    if (fonts.length) parts.push([...new Set(fonts)].join(", "));
  }
  if (allowed.brand && style.links?.length)
    parts.push(tn(style.links.length, "{count} header link", "{count} header links"));
  return parts.join(" · ");
}

type Section = "theme" | "brand" | "look" | "header" | "footer";

function Badge({ plan }: { plan: "Plus" | "Pro" }) {
  return (
    <span className="rounded-sm border border-tint-edge px-1 text-[10px] leading-4 font-semibold text-tint-foreground">
      {plan}
    </span>
  );
}

/** A folding part of the panel: its name, what it holds now, and its options. */
function Part({
  id,
  open,
  onToggle,
  icon,
  title,
  summary,
  badge,
  children,
}: {
  id: Section;
  open: boolean;
  onToggle: (id: Section) => void;
  icon: ReactNode;
  title: string;
  summary?: string;
  badge?: "Plus" | "Pro";
  children: ReactNode;
}) {
  return (
    <section className="border-b">
      <button
        type="button"
        className="flex h-11 w-full items-center gap-2.5 px-4 text-left hover:bg-muted"
        aria-expanded={open}
        aria-controls={`look-${id}`}
        onClick={() => onToggle(id)}
      >
        <span className="text-muted-foreground" aria-hidden>
          {icon}
        </span>
        <span className="text-[13px] font-semibold">{title}</span>
        {badge && <Badge plan={badge} />}
        <span className="ml-auto min-w-0 truncate pl-2 text-xs text-muted-foreground">
          {open ? "" : summary}
        </span>
        {open ? (
          <ChevronDown
            className="size-3.5 flex-none text-muted-foreground"
            aria-hidden
          />
        ) : (
          <ChevronRight
            className="size-3.5 flex-none text-muted-foreground"
            aria-hidden
          />
        )}
      </button>
      {open && (
        <div id={`look-${id}`} className="flex flex-col gap-3 px-4 pt-1 pb-4">
          {children}
        </div>
      )}
    </section>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="text-xs font-medium">
        {label}
      </label>
      <div className="mt-1">{children}</div>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function ToggleRow({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className={cn("flex items-start gap-3", disabled && "opacity-50")}>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-medium">{label}</div>
        <div className="text-xs text-muted-foreground">{hint}</div>
      </div>
      <Switch checked={checked} onChange={onChange} label={label} disabled={disabled} />
    </div>
  );
}

/** A note in a part the owner's plan doesn't give. */
function Locked({
  text,
  plan,
  openPlans,
}: {
  text: string;
  plan: "plus" | "pro";
  openPlans: () => void;
}) {
  return (
    <p className="rounded-md border border-tint-edge bg-tint-soft px-3 py-2 text-xs">
      {text}{" "}
      <PlansLink onClick={openPlans} offer={plan === "plus" ? brandOffer : lookOffer} />
    </p>
  );
}

const INPUT =
  "h-8 w-full rounded-md border bg-background px-2 text-[13px] outline-none focus:border-ring disabled:opacity-50";

/**
 * The whole window for a site's look: its options on the left in folding parts, the home page
 * as it will look on the right. Changes are kept as they are made; the site takes them when
 * it is published again, as with themes.
 */
export function CustomizeSite({
  server,
  projectId,
  address,
  initial,
  theme,
  allowedTheme,
  siteTheme,
  keptThemeName,
  setTheme,
  published,
  busy,
  publishProblem,
  onPublish,
  onSaved,
  openPlans,
  onBack,
  onClose,
}: {
  server: Server;
  projectId: string;
  /** The site's address as people say it. */
  address: string;
  initial: SiteStyleState;
  theme: SiteTheme;
  allowedTheme: (id: SiteTheme) => boolean;
  /** The published site's theme, if any. */
  siteTheme: SiteTheme | null;
  /** A theme the site keeps from an earlier plan. */
  keptThemeName?: string;
  setTheme: (theme: SiteTheme) => void;
  published: boolean;
  busy: boolean;
  /** What went wrong when publishing, from the Publish dialog. */
  publishProblem?: string | null;
  onPublish: () => Promise<void>;
  onSaved: (state: SiteStyleState) => void;
  openPlans: () => void;
  /** Back to the Publish dialog. */
  onBack: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [style, setStyle] = useState<SiteStyle>(initial.style);
  const { allowed } = initial;
  const pages = initial.pages ?? [];
  const [open, setOpen] = useState<Section | null>("brand");
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const [scheme, setScheme] = useState<"light" | "dark">("light");
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState<"idle" | "saving" | "saved">("idle");
  const [problem, setProblem] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  // The logo's bytes this session, to make the icon and the share card from.
  const logoBytes = useRef<{ hash: string; bytes: Uint8Array; type: string } | null>(
    null,
  );
  const cardKey = useRef<string | null>(null);
  const dirty = useRef(false);
  const saved = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const change = (next: Partial<SiteStyle>) => {
    dirty.current = true;
    setStyle((current) => ({ ...current, ...next }));
  };

  const upload = useCallback(
    async (bytes: Uint8Array, type: string, name: string): Promise<SiteStyleFile> => {
      const hash = await sha256Hex(bytes);
      await server.uploadAsset(projectId, hash, bytes, type);
      return { hash, name };
    },
    [server, projectId],
  );

  /** The share card made from the logo, name and color, when the owner has no picture of their own. */
  const withCard = useCallback(
    async (current: SiteStyle): Promise<SiteStyle> => {
      const own = current.shareImage && current.shareImage.name !== CARD_NAME;
      if (own || !allowed.brand) return current;
      const name = current.name?.trim();
      if (!name && !current.logo) return { ...current, shareImage: null };
      const color = (allowed.look && current.accent) || "#9a4a1c";
      const logo =
        current.logo && logoBytes.current?.hash === current.logo.hash
          ? logoBytes.current
          : null;
      const key = `${current.logo?.hash ?? ""}|${name ?? ""}|${color}`;
      // A logo saved in an earlier session: its card is already made.
      if (key === cardKey.current || (current.logo && !logo && current.shareImage))
        return current;
      const bytes = await shareCard({ name: name || address, color, logo });
      cardKey.current = key;
      return { ...current, shareImage: await upload(bytes, "image/png", CARD_NAME) };
    },
    [allowed, address, upload],
  );

  // Keep changes a moment after the last one.
  useEffect(() => {
    if (!dirty.current) return;
    setSaving("saving");
    const timer = window.setTimeout(() => {
      saved.current = (async () => {
        try {
          const ready = await withCard(style);
          const state = await server.saveSiteStyle(projectId, ready);
          dirty.current = false;
          if (ready.shareImage !== style.shareImage)
            setStyle((current) => ({ ...current, shareImage: ready.shareImage }));
          onSaved(state);
          setSaving("saved");
          setProblem(null);
        } catch (error) {
          setSaving("idle");
          setProblem(messageOf(error));
        }
      })();
    }, 700);
    return () => window.clearTimeout(timer);
  }, [style, server, projectId, withCard, onSaved]);

  // The preview, a moment after the last change.
  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(() => {
      server.previewSite(projectId, style, theme, scheme).then(
        (html) => current && setPreview(html),
        (error: unknown) => current && setProblem(messageOf(error)),
      );
    }, 300);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [server, projectId, style, theme, scheme]);

  const run = async (work: () => Promise<void>) => {
    setWorking(true);
    setProblem(null);
    try {
      await work();
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setWorking(false);
    }
  };

  const pickLogo = (file: File) =>
    run(async () => {
      if (!LOGO_TYPES.includes(file.type))
        throw new Error(t("Use an SVG, PNG, JPEG or WebP picture."));
      if (file.size > MAX_LOGO_BYTES)
        throw new Error(t("Use a picture of up to 1 MB."));
      const bytes = new Uint8Array(await file.arrayBuffer());
      const name = file.name.replace(/[/\\\s]+/g, "-").slice(-120) || "logo";
      const logo = await upload(bytes, file.type, name);
      logoBytes.current = { hash: logo.hash, bytes, type: file.type };
      const wantsIcon = style.icon === undefined || style.icon?.name === ICON_NAME;
      const icon = wantsIcon
        ? await upload(await iconFromLogo(bytes, file.type), "image/png", ICON_NAME)
        : style.icon;
      change({ logo, icon });
    });

  const setLogoIcon = (on: boolean) =>
    run(async () => {
      if (!on) return change({ icon: null });
      const logo = logoBytes.current;
      if (!logo || logo.hash !== style.logo?.hash)
        throw new Error(t("Choose the logo again to make the tab icon from it."));
      change({
        icon: await upload(
          await iconFromLogo(logo.bytes, logo.type),
          "image/png",
          ICON_NAME,
        ),
      });
    });

  const pickShareImage = (file: File) =>
    run(async () => {
      if (!["image/png", "image/jpeg"].includes(file.type))
        throw new Error(t("Use a PNG or JPEG picture."));
      if (file.size > 2 * MAX_LOGO_BYTES)
        throw new Error(t("Use a picture of up to 2 MB."));
      const bytes = new Uint8Array(await file.arrayBuffer());
      const name = file.name.replace(/[/\\\s]+/g, "-").slice(-120) || "share";
      change({
        shareImage: await upload(
          bytes,
          file.type,
          name === CARD_NAME ? "share.png" : name,
        ),
      });
    });

  const publish = () =>
    run(async () => {
      await saved.current;
      if (dirty.current) {
        const ready = await withCard(style);
        onSaved(await server.saveSiteStyle(projectId, ready));
        dirty.current = false;
      }
      await onPublish();
    });

  const links = style.links ?? [];
  const setLinks = (next: SiteHeaderLink[]) => change({ links: next });
  const accent = style.accent ?? null;
  const themeName = SITE_THEMES.find((option) => option.id === theme)?.name ?? "";
  const toggle = (id: Section) => setOpen((current) => (current === id ? null : id));
  const fontOptions = (empty: string) => [
    { value: "" as const, label: empty },
    ...SITE_FONT_CHOICES.map((font) => ({
      value: font.id,
      label: `${font.name} · ${font.serif ? t("Serif") : t("Sans serif")}`,
    })),
  ];
  const ownCard = style.shareImage && style.shareImage.name !== CARD_NAME;

  return (
    <dialog
      ref={ref}
      className="fixed inset-0 m-0 flex h-full max-h-none w-full max-w-none flex-col bg-background p-0 text-foreground"
      aria-labelledby="customize-title"
      style={
        {
          "--sk-settings-switch-off":
            "color-mix(in oklch, var(--muted-foreground) 40%, var(--muted))",
        } as CSSProperties
      }
      onCancel={(event) => {
        event.preventDefault();
        onBack();
      }}
    >
      <header className="flex h-12 flex-none items-center gap-2 border-b px-3">
        <button
          type="button"
          className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label={t("Back to Publish")}
          title={t("Back to Publish")}
          onClick={onBack}
        >
          <ArrowLeft className="size-4" aria-hidden />
        </button>
        <h2 id="customize-title" className="text-sm font-semibold">
          {t("Customize site")}
        </h2>
        <span className="min-w-0 truncate text-[13px] text-muted-foreground">
          {address}
        </span>
        <span className="flex-1" />
        <span className="text-xs text-muted-foreground" role="status">
          {saving === "saving" ? t("Saving…") : saving === "saved" ? t("Saved") : ""}
        </span>
        <Segmented
          value={device}
          onChange={setDevice}
          label={t("Preview size")}
          options={[
            {
              value: "desktop",
              label: t("Computer"),
              icon: <Monitor className="size-3.5" />,
            },
            {
              value: "phone",
              label: t("Phone"),
              icon: <Smartphone className="size-3.5" />,
            },
          ]}
        />
        <Segmented
          value={scheme}
          onChange={setScheme}
          label={t("Preview colors")}
          options={[
            { value: "light", label: t("Light"), icon: <Sun className="size-3.5" /> },
            { value: "dark", label: t("Dark"), icon: <Moon className="size-3.5" /> },
          ]}
        />
        <button type="button" className={BUTTON} onClick={onClose}>
          {t("Close")}
        </button>
        <button
          type="button"
          className={cn(PRIMARY_BUTTON, "whitespace-nowrap")}
          disabled={busy || working}
          onClick={() => void publish()}
        >
          {busy ? t("Working…") : published ? t("Publish again") : t("Publish")}
        </button>
      </header>

      <div className="flex min-h-0 flex-1">
        <div className="w-[340px] flex-none overflow-y-auto border-r">
          <Part
            id="theme"
            open={open === "theme"}
            onToggle={toggle}
            icon={<Palette className="size-4" />}
            title={t("Theme")}
            summary={themeName}
          >
            <div className="grid grid-cols-2 gap-1.5">
              {SITE_THEMES.map((option) => (
                <ThemeOption
                  key={option.id}
                  theme={option}
                  checked={theme === option.id}
                  locked={!allowedTheme(option.id)}
                  current={siteTheme === option.id}
                  onPick={() => setTheme(option.id)}
                />
              ))}
            </div>
            {keptThemeName && (
              <p className="text-xs text-muted-foreground">
                {t(
                  "The site keeps the {theme} theme until you publish again. On Free, publishing again gives it the Cursive theme.",
                  { theme: keptThemeName },
                )}{" "}
                <PlansLink onClick={openPlans} />
              </p>
            )}
          </Part>

          <Part
            id="brand"
            open={open === "brand"}
            onToggle={toggle}
            icon={<ImageIcon className="size-4" />}
            title={t("Name and logo")}
            summary={(allowed.brand && style.name) || ""}
            badge={allowed.brand ? undefined : "Plus"}
          >
            {!allowed.brand && (
              <Locked
                text={t(
                  "Your own name, logo, header and footer come with Plus and Pro.",
                )}
                plan="plus"
                openPlans={openPlans}
              />
            )}
            <Field
              label={t("Site name")}
              htmlFor="look-name"
              hint={t(
                "Shown in the header, the browser tab and when the site is shared. Empty: the project's name.",
              )}
            >
              <input
                id="look-name"
                className={INPUT}
                maxLength={80}
                disabled={!allowed.brand}
                value={style.name ?? ""}
                onChange={(event) => change({ name: event.target.value })}
              />
            </Field>
            <Field
              label={t("Logo")}
              hint={t("SVG, PNG, JPEG or WebP, up to 1 MB. Square works best.")}
            >
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-[13px]">
                  {style.logo
                    ? style.logo.name
                    : t("No logo: the first letter of the name")}
                </span>
                <label
                  className={cn(
                    BUTTON,
                    "inline-flex cursor-pointer items-center",
                    !allowed.brand && "pointer-events-none opacity-50",
                  )}
                >
                  {style.logo ? t("Replace") : t("Choose…")}
                  <input
                    type="file"
                    accept={LOGO_TYPES.join(",")}
                    className="sr-only"
                    disabled={!allowed.brand || working}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) void pickLogo(file);
                    }}
                  />
                </label>
                {style.logo && (
                  <button
                    type="button"
                    className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                    aria-label={t("Remove the logo")}
                    title={t("Remove the logo")}
                    disabled={!allowed.brand}
                    onClick={() =>
                      change({
                        logo: null,
                        icon: style.icon?.name === ICON_NAME ? null : style.icon,
                      })
                    }
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                )}
              </div>
            </Field>
            <ToggleRow
              label={t("Use the logo as the browser tab icon")}
              hint={t(
                "Also the icon when a reader adds the site to their home screen.",
              )}
              checked={!!style.icon}
              disabled={!allowed.brand || !style.logo || working}
              onChange={(on) => void setLogoIcon(on)}
            />
            <Field
              label={t("Share image")}
              hint={
                ownCard
                  ? t("Your own picture.")
                  : t("Made from your logo, name and color when you change them.")
              }
            >
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-[13px]">
                  {style.shareImage
                    ? ownCard
                      ? style.shareImage.name
                      : t("Made for you")
                    : t("None yet")}
                </span>
                <label
                  className={cn(
                    BUTTON,
                    "inline-flex cursor-pointer items-center",
                    !allowed.brand && "pointer-events-none opacity-50",
                  )}
                >
                  {t("Upload your own…")}
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    className="sr-only"
                    disabled={!allowed.brand || working}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) void pickShareImage(file);
                    }}
                  />
                </label>
                {ownCard && (
                  <button
                    type="button"
                    className={QUIET_BUTTON}
                    onClick={() => {
                      cardKey.current = null;
                      change({ shareImage: null });
                    }}
                  >
                    {t("Make one for me")}
                  </button>
                )}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("1200 × 630 pixels, PNG or JPEG.")}
              </p>
            </Field>
          </Part>

          <Part
            id="look"
            open={open === "look"}
            onToggle={toggle}
            icon={<Type className="size-4" />}
            title={t("Colors and fonts")}
            summary={
              allowed.look
                ? lookSummary(
                    { ...style, links: [], logo: null, name: "" },
                    { brand: false, look: true },
                  ) || t("Theme's own")
                : ""
            }
            badge={allowed.look ? undefined : "Pro"}
          >
            {!allowed.look && (
              <Locked
                text={t(
                  "Colors, fonts and leaving out “Published with Cursive” come with Pro.",
                )}
                plan="pro"
                openPlans={openPlans}
              />
            )}
            <Field label={t("Accent color")}>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  className={cn(
                    "h-7 rounded-full border px-2.5 text-xs",
                    !accent && "border-ring bg-muted font-medium",
                  )}
                  disabled={!allowed.look}
                  onClick={() => change({ accent: null })}
                >
                  {t("Theme's own")}
                </button>
                {SWATCHES.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    className={cn(
                      "size-7 rounded-full border-2 border-background ring-1 ring-border disabled:opacity-50",
                      accent === swatch.hex && "ring-2 ring-foreground",
                    )}
                    style={{ background: swatch.hex }}
                    aria-label={swatch.name()}
                    aria-pressed={accent === swatch.hex}
                    title={swatch.name()}
                    disabled={!allowed.look}
                    onClick={() => change({ accent: swatch.hex })}
                  />
                ))}
                <label
                  className={cn(
                    "relative grid size-7 cursor-pointer place-items-center rounded-full border text-muted-foreground",
                    !allowed.look && "pointer-events-none opacity-50",
                  )}
                  title={t("Another color")}
                >
                  <Plus className="size-3.5" aria-hidden />
                  <input
                    type="color"
                    className="absolute inset-0 cursor-pointer opacity-0"
                    aria-label={t("Another color")}
                    disabled={!allowed.look}
                    value={accent ?? "#9a4a1c"}
                    onChange={(event) =>
                      change({ accent: event.target.value.toLowerCase() })
                    }
                  />
                </label>
              </div>
              {accent && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {accent.toUpperCase()} ·{" "}
                  {contrastWithWhite(accent) >= 4.5
                    ? t(
                        "Reads well on light pages. Dark pages get a lighter shade of it.",
                      )
                    : t(
                        "Too light to read on white, so light pages get a darker shade of it.",
                      )}
                </p>
              )}
            </Field>
            <Field label={t("Headings")} htmlFor="look-heading">
              <Select
                id="look-heading"
                className="w-full"
                disabled={!allowed.look}
                value={style.headingFont ?? ""}
                options={fontOptions(t("Theme's own"))}
                onChange={(value) => change({ headingFont: value || null })}
              />
            </Field>
            <Field label={t("Text")} htmlFor="look-text">
              <Select
                id="look-text"
                className="w-full"
                disabled={!allowed.look}
                value={style.textFont ?? ""}
                options={fontOptions(t("Theme's own"))}
                onChange={(value) => change({ textFont: value || null })}
              />
            </Field>
          </Part>

          <Part
            id="header"
            open={open === "header"}
            onToggle={toggle}
            icon={<PanelTop className="size-4" />}
            title={t("Header")}
            summary={
              allowed.brand && links.length
                ? tn(links.length, "{count} link", "{count} links")
                : ""
            }
            badge={allowed.brand ? undefined : "Plus"}
          >
            <Field
              label={t("Links in the header")}
              hint={t("Up to 6. Link a page of this site or a web address.")}
            >
              <ul className="flex flex-col gap-1.5">
                {links.map((link, index) => (
                  <li
                    key={index}
                    className="flex flex-col gap-1 rounded-md border p-1.5"
                  >
                    <div className="flex items-center gap-1">
                      <input
                        className={cn(INPUT, "h-7")}
                        aria-label={t("Link text")}
                        placeholder={t("Link text")}
                        maxLength={40}
                        disabled={!allowed.brand}
                        value={link.label}
                        onChange={(event) =>
                          setLinks(
                            links.map((one, i) =>
                              i === index ? { ...one, label: event.target.value } : one,
                            ),
                          )
                        }
                      />
                      <button
                        type="button"
                        className="grid size-7 flex-none place-items-center rounded-md text-muted-foreground hover:bg-muted disabled:opacity-30"
                        aria-label={t("Move up")}
                        title={t("Move up")}
                        disabled={!allowed.brand || index === 0}
                        onClick={() => {
                          const next = [...links];
                          [next[index - 1], next[index]] = [
                            next[index]!,
                            next[index - 1]!,
                          ];
                          setLinks(next);
                        }}
                      >
                        <ArrowUp className="size-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        className="grid size-7 flex-none place-items-center rounded-md text-muted-foreground hover:bg-muted disabled:opacity-30"
                        aria-label={t("Move down")}
                        title={t("Move down")}
                        disabled={!allowed.brand || index === links.length - 1}
                        onClick={() => {
                          const next = [...links];
                          [next[index + 1], next[index]] = [
                            next[index]!,
                            next[index + 1]!,
                          ];
                          setLinks(next);
                        }}
                      >
                        <ArrowDown className="size-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        className="grid size-7 flex-none place-items-center rounded-md text-muted-foreground hover:bg-muted"
                        aria-label={t("Remove the link")}
                        title={t("Remove the link")}
                        disabled={!allowed.brand}
                        onClick={() => setLinks(links.filter((_, i) => i !== index))}
                      >
                        <X className="size-3.5" aria-hidden />
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-muted-foreground" aria-hidden>
                        {link.url !== undefined ? (
                          <ExternalLink className="size-3.5" />
                        ) : (
                          <FileText className="size-3.5" />
                        )}
                      </span>
                      {link.url !== undefined ? (
                        <input
                          className={cn(INPUT, "h-7")}
                          aria-label={t("Web address")}
                          placeholder="https://"
                          disabled={!allowed.brand}
                          value={link.url}
                          onChange={(event) =>
                            setLinks(
                              links.map((one, i) =>
                                i === index
                                  ? { label: one.label, url: event.target.value.trim() }
                                  : one,
                              ),
                            )
                          }
                        />
                      ) : (
                        <Select
                          className="h-7 w-full"
                          aria-label={t("Page")}
                          disabled={!allowed.brand}
                          value={link.page ?? ""}
                          placeholder={t("Choose a page")}
                          options={pages.map((page) => ({
                            value: page.path,
                            label: page.title,
                          }))}
                          onChange={(value) =>
                            setLinks(
                              links.map((one, i) =>
                                i === index
                                  ? {
                                      label:
                                        one.label ||
                                        pages.find((page) => page.path === value)
                                          ?.title ||
                                        "",
                                      page: value,
                                    }
                                  : one,
                              ),
                            )
                          }
                        />
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              {links.length < MAX_LINKS && (
                <div className="mt-1.5 flex gap-1">
                  <button
                    type="button"
                    className={cn(
                      QUIET_BUTTON,
                      "inline-flex items-center gap-1.5 px-2",
                    )}
                    disabled={!allowed.brand || pages.length === 0}
                    onClick={() =>
                      setLinks([
                        ...links,
                        { label: pages[0]?.title ?? "", page: pages[0]?.path ?? "" },
                      ])
                    }
                  >
                    <Plus className="size-3.5" aria-hidden />
                    {t("Link a page")}
                  </button>
                  <button
                    type="button"
                    className={cn(
                      QUIET_BUTTON,
                      "inline-flex items-center gap-1.5 px-2",
                    )}
                    disabled={!allowed.brand}
                    onClick={() => setLinks([...links, { label: "", url: "https://" }])}
                  >
                    <Plus className="size-3.5" aria-hidden />
                    {t("Link a web address")}
                  </button>
                </div>
              )}
            </Field>
            <ToggleRow
              label={t("Page list on the left")}
              hint={t("Readers can still open it from the menu on phones.")}
              checked={style.pageList !== false}
              disabled={!allowed.brand}
              onChange={(on) => change({ pageList: on })}
            />
          </Part>

          <Part
            id="footer"
            open={open === "footer"}
            onToggle={toggle}
            icon={<PanelBottom className="size-4" />}
            title={t("Footer")}
            summary={allowed.brand && style.footer ? t("Your text") : ""}
            badge={allowed.brand ? undefined : "Plus"}
          >
            <Field
              label={t("Footer text")}
              htmlFor="look-footer"
              hint={t("One line. Bold, italics and links work as in your pages.")}
            >
              <textarea
                id="look-footer"
                className={cn(INPUT, "h-auto min-h-16 py-1.5")}
                rows={3}
                maxLength={200}
                disabled={!allowed.brand}
                value={style.footer ?? ""}
                onChange={(event) =>
                  change({ footer: event.target.value.replace(/\n/g, " ") })
                }
              />
            </Field>
            <ToggleRow
              label={t("Show “Published with Cursive”")}
              hint={
                allowed.look
                  ? t("Report this page always stays.")
                  : t("Leaving it out comes with Pro. Report this page always stays.")
              }
              checked={!(allowed.look && style.whiteLabel)}
              disabled={!allowed.look}
              onChange={(on) => change({ whiteLabel: !on })}
            />
          </Part>
          {(problem ?? publishProblem) && (
            <p className="px-4 py-3 text-[13px] text-destructive" role="alert">
              {problem ?? publishProblem}
            </p>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col bg-muted/60 p-4">
          <p className="mb-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Eye className="size-3.5" aria-hidden />
            {published
              ? t("Preview of the home page. Changes go live when you publish again.")
              : t("Preview of the home page. It goes live when you publish.")}
          </p>
          <div
            className={cn(
              "min-h-0 flex-1 overflow-hidden rounded-lg border bg-background shadow-sm",
              device === "phone" && "mx-auto w-[390px] max-w-full",
            )}
          >
            {preview ? (
              <iframe
                title={t("Preview of the home page")}
                sandbox=""
                srcDoc={preview}
                className="size-full border-0"
              />
            ) : (
              <p className="p-4 text-[13px] text-muted-foreground" role="status">
                {t("Loading…")}
              </p>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}
