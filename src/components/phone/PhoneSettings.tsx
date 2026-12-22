import type { ReactNode } from "react";
import { Sheet } from "@scholarkit/mobile";
import { t } from "@scholarkit/i18n";

/**
 * Settings on the phone (mock 12): the account with its plan and AI credits, bought in the App
 * Store or Google Play here, and the app's version.
 */
export function PhoneSettings({
  account,
  version,
  onClose,
}: {
  /** The account card and its plan's rows. */
  account?: ReactNode;
  /** The app's version, for support. */
  version?: string;
  onClose: () => void;
}) {
  return (
    <Sheet title={t("Settings")} closeLabel={t("Done")} onClose={onClose}>
      {account && (
        <>
          <h3 className="phone-section">{t("Account")}</h3>
          <div className="cursive-phone-settings-account">{account}</div>
        </>
      )}
      {version && (
        <p className="phone-fine text-center">{t("Cursive {version}", { version })}</p>
      )}
    </Sheet>
  );
}
