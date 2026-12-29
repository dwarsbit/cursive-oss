import type { OwnDomainInfo } from "@scholarkit/account-menu";
import type { Site, SitePlacement } from "./server";
import { siteThemeOf, type SiteTheme } from "./site-themes";

/** What the Publish dialog would publish now. */
export interface PublishChoices {
  slug: string;
  theme: SiteTheme;
  map: boolean;
  placement: SitePlacement;
  noindex: boolean;
  /** The project of the site it goes below, or null. */
  parent: string | null;
}

/** The rows whose choice differs from the published site: they change when it is published again. */
export interface PendingChanges {
  address: boolean;
  look: boolean;
  map: boolean;
  placement: boolean;
  noindex: boolean;
}

export function pendingChanges(
  site: Site | null,
  choices: PublishChoices,
): PendingChanges {
  if (!site)
    return {
      address: false,
      look: false,
      map: false,
      placement: false,
      noindex: false,
    };
  return {
    address:
      choices.slug.trim().toLowerCase() !== site.slug ||
      (site.parent !== undefined && site.parent !== choices.parent),
    look: siteThemeOf(site.theme) !== choices.theme,
    map: (site.map ?? false) !== choices.map,
    placement: site.placement !== undefined && site.placement !== choices.placement,
    noindex: site.noindex !== undefined && site.noindex !== choices.noindex,
  };
}

export const anyPending = (pending: PendingChanges) =>
  Object.values(pending).some(Boolean);

/** Where readers find the site now: its own domain once that is live, else its scholark.it address. */
export function liveUrl(site: Site, domain: OwnDomainInfo | null): string {
  return domain?.status === "live" ? domain.url : site.url;
}

/**
 * How many pins the owner's sites page has with this site's choice: the
 * server counts the other pinned sites, so this site adds one when pinned.
 */
export const pinsWith = (otherPins: number, placement: SitePlacement) =>
  otherPins + (placement === "pin" ? 1 : 0);
