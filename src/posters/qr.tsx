import { QrCode } from "@scholarkit/account-menu/qr";
import { t } from "@scholarkit/i18n";

/**
 * A poster's QR code: it opens the poster's page on the project's site.
 * The address names the page by its file, `<site>/_page/<path>`, and the
 * site sends the reader on to wherever the page is: a page's own address
 * changes with its title and with the other pages.
 */

/** The project's site, as far as a poster's QR code needs it. */
export interface PosterSite {
  /** The site's address, ending in a slash; the one it will have when it isn't published yet. */
  url: string;
  published: boolean;
}

/** The address a poster's QR code opens. */
export const posterLink = (site: PosterSite, path: string) =>
  `${site.url}_page/${path.split("/").map(encodeURIComponent).join("/")}`;

/** An address as people say it: without the scheme. */
export const shortLink = (url: string) => url.replace(/^https?:\/\//, "");

/** The QR code in a poster's header: on white, with what it does under it. */
export function PosterQr({ link }: { link: string }) {
  return (
    <div className="poster-qr">
      <QrCode text={link} />
      <span className="poster-qr-caption">{t("Scan to read it online")}</span>
    </div>
  );
}
