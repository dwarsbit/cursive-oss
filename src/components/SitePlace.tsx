import { Select } from "@scholarkit/editor/components/Select";
import { cn } from "@scholarkit/editor/lib/cn";
import { t, tn } from "@scholarkit/i18n";
import type { SiteNesting } from "@/lib/server";

/** An address as people say it: without the scheme. */
export const shortUrl = (url: string) =>
  url.replace(/^https?:\/\//, "").replace(/\/$/, "");

/** What a site's address starts with, by the site it is below; its owner's sites page otherwise. */
export const baseOf = (
  nesting: SiteNesting | undefined,
  parent: string | null,
  baseUrl: string,
) => nesting?.above.find((site) => site.projectId === parent)?.url ?? baseUrl;

function Tile({ title }: { title: string }) {
  return (
    <span
      className="grid size-[18px] flex-none place-items-center rounded-[4px] bg-tint text-2xs font-semibold text-primary-foreground"
      aria-hidden="true"
    >
      {[...title.trim()][0]?.toUpperCase() ?? "@"}
    </span>
  );
}

/** Where a site goes: right on the owner's sites page, or below another site of theirs. */
export function SitePlace({
  nesting,
  parent,
  onChange,
  baseUrl,
  slug,
}: {
  nesting: SiteNesting;
  /** The project of the site it is below, or null for the sites page. */
  parent: string | null;
  onChange: (parent: string | null) => void;
  baseUrl: string;
  slug: string;
}) {
  const { above, below, front } = nesting;
  if (front)
    return (
      <p className="mb-3 text-[13px] text-muted-foreground">
        {t(
          "This site is the front page of your sites page, so visitors find it at {address}.",
          { address: shortUrl(baseUrl) },
        )}
      </p>
    );
  if (below > 0)
    return (
      <p className="mb-3 text-[13px] text-muted-foreground">
        {tn(
          below,
          "{count} site is below this one. It moves along with the address.",
          "{count} sites are below this one. They move along with the address.",
        )}
      </p>
    );
  if (above.length === 0) return null;
  const option = (id: string, checked: boolean, pick: () => void) => (
    <input
      type="radio"
      name="site-place"
      id={id}
      className="mt-0.5 size-4 flex-none accent-tint"
      checked={checked}
      onChange={pick}
    />
  );
  const row = "flex gap-2.5 border-t px-3 py-2.5 text-[13px] first:border-t-0";
  return (
    <div
      className="mb-3 overflow-hidden rounded-lg border"
      role="radiogroup"
      aria-label={t("Where the site goes")}
    >
      <label className={cn(row, "cursor-pointer", !parent && "bg-tint-soft")}>
        {option("site-place-page", !parent, () => onChange(null))}
        <span className="min-w-0">
          <span className="font-medium">{t("On your sites page")}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {shortUrl(`${baseUrl}${slug}`)}
          </span>
        </span>
      </label>
      <div className={cn(row, parent && "bg-tint-soft")}>
        {option("site-place-below", Boolean(parent), () =>
          onChange(parent ?? above[0]!.projectId),
        )}
        <div className="min-w-0 flex-1">
          <label htmlFor="site-place-below" className="cursor-pointer">
            <span className="font-medium">{t("Below another site")}</span>
            <span className="block text-xs text-muted-foreground">
              {t("Readers find it there, and sign in once for all sites below it.")}
            </span>
          </label>
          {parent && (
            <Select
              className="mt-2 h-8 w-full rounded-md border bg-background px-2 text-[13px]"
              aria-label={t("The site it goes below")}
              value={parent}
              onChange={onChange}
              options={above.map((site) => ({
                value: site.projectId,
                label: site.title,
                icon: <Tile title={site.title} />,
              }))}
            />
          )}
        </div>
      </div>
    </div>
  );
}
