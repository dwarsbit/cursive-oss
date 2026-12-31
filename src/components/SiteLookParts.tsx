import { useUpgrade, type UpgradeOffer } from "@scholarkit/account-menu";
import { cn } from "@scholarkit/editor/lib/cn";
import { t } from "@scholarkit/i18n";
import type { SiteThemeInfo } from "@/lib/site-themes";

/**
 * A theme in the picker: a small sample of its colors and type, then its name. A theme the
 * owner's plan doesn't give is locked, with a Plus badge, or Current when the site still has it.
 */
export function ThemeOption({
  theme,
  checked,
  locked,
  current,
  onPick,
}: {
  theme: SiteThemeInfo;
  checked: boolean;
  locked: boolean;
  /** The published site has this theme. */
  current: boolean;
  onPick: () => void;
}) {
  return (
    <label
      className={cn(
        "relative flex flex-col gap-1.5 rounded-md border p-1.5 has-[:focus-visible]:border-ring",
        locked ? "cursor-default" : "cursor-pointer",
        checked ? "border-tint-edge bg-tint-soft" : !locked && "hover:bg-muted",
      )}
    >
      <input
        type="radio"
        name="site-theme"
        className="sr-only"
        checked={checked}
        disabled={locked}
        onChange={onPick}
      />
      {locked && (
        <span
          className={cn(
            "absolute top-2.5 right-2.5 rounded-sm border bg-background px-1 text-[10px] leading-4 font-semibold",
            current ? "text-foreground" : "border-tint-edge text-tint-foreground",
          )}
        >
          {current ? t("Current") : "Plus"}
        </span>
      )}
      <span
        aria-hidden="true"
        className={cn(
          "flex h-12 flex-col justify-between rounded-sm border p-1.5",
          locked && "opacity-45",
        )}
        style={{ background: theme.ground, color: theme.ink }}
      >
        <span
          className="text-[13px] leading-none"
          style={{ fontFamily: theme.font, fontWeight: theme.weight }}
        >
          {t("Aa")}
        </span>
        <span className="flex items-center gap-1">
          <span
            className="h-1.5 w-6"
            style={{
              background: theme.accent,
              borderRadius: theme.radius,
              outline: theme.outline ? `1px solid ${theme.outline}` : undefined,
            }}
          />
          <span
            className="h-px flex-1"
            style={{ background: theme.ink, opacity: 0.35 }}
          />
        </span>
      </span>
      <span className={cn("px-0.5", locked && "opacity-45")}>
        <span className="block text-xs font-medium">{theme.name}</span>
        <span className="block text-[11px] leading-snug text-muted-foreground">
          {theme.hint}
        </span>
      </span>
    </label>
  );
}

/** The themes on Plus and Pro, in the upgrade dialog where the app has one. */
const themesOffer = (): UpgradeOffer => ({
  plan: "plus",
  feature: t("Site themes"),
  title: t("Get every site theme and more with Plus"),
  sentence: t("Give your published sites another look: every theme, on every site."),
  highlight: t("More site themes for Cursive"),
});

export function PlansLink({
  onClick,
  offer = themesOffer,
}: {
  onClick: () => void;
  offer?: () => UpgradeOffer;
}) {
  const upgrade = useUpgrade();
  return (
    <button
      type="button"
      className="font-medium text-foreground underline underline-offset-2"
      onClick={upgrade ? () => upgrade(offer()) : onClick}
    >
      {t("See plans")}
    </button>
  );
}

/** A site's own name, logo, header and footer, on Plus and Pro. */
export const brandOffer = (): UpgradeOffer => ({
  plan: "plus",
  feature: t("Site customizing"),
  title: t("Give your sites your own name and logo with Plus"),
  sentence: t(
    "Your logo, tab icon and share image, links in the header and your own footer line, on every site.",
  ),
  highlight: t("Your own name, logo, header and footer on Cursive sites"),
});

/** A site's own colors and typefaces, without "Published with Cursive", on Pro. */
export const lookOffer = (): UpgradeOffer => ({
  plan: "pro",
  feature: t("Site colors and fonts"),
  title: t("Make your sites fully your own with Pro"),
  sentence: t(
    "Your own accent color and typefaces on any theme, and no “Published with Cursive” in the footer.",
  ),
  highlight: t("Your own colors and fonts on Cursive sites"),
});

/** A site with a password, on Plus and Pro, or for a list of people or a course, on Pro. */
export const accessOffer =
  (kind: "open" | "password" | "list" | "course") => (): UpgradeOffer =>
    kind === "list" || kind === "course"
      ? {
          plan: "pro",
          feature: t("Sites for people on a list"),
          title: t("Choose who can view your sites with Pro"),
          sentence: t(
            "Only people on your list open the site, with their email address and a code. You see who signed in, and you can take someone off at any time.",
          ),
          highlight: t("Cursive sites for people on your list"),
        }
      : {
          plan: "plus",
          feature: t("Sites with a password"),
          title: t("Close your sites with a password with Plus"),
          sentence: t(
            "Only people with the password open the site, its pictures and its files. Change the password and everyone is signed out.",
          ),
          highlight: t("Cursive sites with a password"),
        };
