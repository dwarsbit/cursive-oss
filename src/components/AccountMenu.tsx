import { RefreshCw } from "lucide-react";
import {
  AccountCard,
  AccountMenu as Menu,
  type MenuAction,
} from "@scholarkit/account-menu";
import { BUTTON } from "@scholarkit/editor/components/Dialog";
import type { Account, Usage } from "@scholarkit/editor/lib/account";
import { cn } from "@scholarkit/editor/lib/cn";
import { t } from "@scholarkit/i18n";

/**
 * The signed-in account at the end of the header, the same menu as in Binder, Polemic and on
 * the Scholarkit home page: who is signed in, the plan with its usage, whether projects
 * sync (in the desktop app), Upgrade, the account page and Sign out.
 */
export function AccountMenu({
  account,
  signedIn = true,
  onSignIn,
  place = "header",
  loadUsage,
  sync,
  onManage,
  onUpgrade,
  sellsInApp,
  openLink,
  external = true,
  onSignOut,
}: {
  /** The signed-in account; null while its name can't be fetched. */
  account: Account | null;
  /** Where it sits: the end of the header, or the Account section of the settings. */
  place?: "header" | "settings";
  /** Whether an account is signed in; the desktop app can be signed out. */
  signedIn?: boolean;
  onSignIn?: () => void;
  /** GET /api/usage, each time the menu opens. */
  loadUsage?: () => Promise<Usage | null>;
  /** The switch that syncs the projects on this computer with the account; undefined in the browser, where they always are. */
  sync?: { on: boolean; set: (on: boolean) => void };
  onManage: () => void;
  /** Opens the account page at this path: the plan, with what the upgrade dialog picked. */
  onUpgrade?: (path: string) => void;
  /** Whether plans and credits are bought in the app itself: the phone app's. */
  sellsInApp?: boolean;
  /** Opens a web address in the browser, such as the pricing page. */
  openLink?: (url: string) => void;
  /** Whether the account page opens in the browser, outside the app. */
  external?: boolean;
  onSignOut: () => Promise<void>;
}) {
  if (!signedIn) {
    if (place === "settings") return <SignInCard onSignIn={onSignIn} />;
    return null;
  }

  const actions: MenuAction[] =
    sync && !sync.on
      ? [
          {
            label: t("Turn on syncing"),
            icon: <RefreshCw aria-hidden />,
            run: async () => sync.set(true),
          },
        ]
      : [];
  const card = {
    account: account && { ...account, photo: account.image },
    plan: account?.plan,
    loadUsage,
    note: sync
      ? sync.on
        ? t("Your projects sync with your account, so they're in the browser too.")
        : t("Syncing is off. Your projects are only on this computer.")
      : undefined,
    actions,
    onManage,
    onUpgrade,
    sellsInApp,
    openLink,
    external,
    onSignOut,
  };
  if (place === "settings") return <AccountCard {...card} />;
  return <Menu {...card} />;
}

/** The Account section while signed out: what an account adds, and Sign in. */
function SignInCard({ onSignIn }: { onSignIn?: () => void }) {
  return (
    <div className="pt-2.5 pb-3">
      <p className="text-xs text-muted-foreground">
        {t(
          "Sign in to sync your projects, share and publish them, and use our assistant with Plus and Pro. Everything else works without an account.",
        )}
      </p>
      {onSignIn && (
        <button type="button" className={cn(BUTTON, "mt-3")} onClick={onSignIn}>
          {t("Sign in")}
        </button>
      )}
    </div>
  );
}
