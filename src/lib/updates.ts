import { desktopUpdater } from "@scholarkit/updates/tauri";
import { isPhone } from "@scholarkit/mobile/phone";
import { isDesktop } from "@/lib/desktop-store";

/**
 * The desktop app's updater: checks for a new version and installs it. Null in the browser, and
 * on the phone, where the store updates the app.
 */
export const updater = isDesktop && !isPhone ? desktopUpdater() : null;

/** Where a new version can be downloaded by hand, when it couldn't be installed. */
export const DOWNLOAD_URL = "https://scholarkit.app/cursive";
