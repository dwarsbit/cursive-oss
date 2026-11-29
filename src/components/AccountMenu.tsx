import { RefreshCw, RefreshCwOff } from "lucide-react";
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
 * the Scholarkit home page: who is signed in, the plan with its usage, whether the open project
 * syncs (in the desktop app), Upgrade, the account page and Sign out.
 */
export function AccountMenu({
  account,
  signedIn = true,
  onSignIn,
  place = "header",
  loadUsage,
  linked,
  onLink,
  onUnlink,
  onManage,
  onUpgrade,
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
  /** Whether the open project syncs with the account; undefined in the browser, where it always does. */
  linked?: boolean;
  onLink?: () => Promise<void>;
  onUnlink?: () => Promise<void>;
  onManage: () => void;
  /** Opens the plan on the account page. */
  onUpgrade?: () => void;
  /** Whether the account page opens in the browser, outside the app. */
  external?: boolean;
  onSignOut: () => Promise<void>;
}) {
  if (!signedIn) {
    if (place === "settings") return <SignInCard onSignIn={onSignIn} />;
    return null;
  }

  const syncs = linked !== undefined && onLink && onUnlink;
  const actions: MenuAction[] = !syncs
    ? []
    : linked
      ? [
          {
            label: t("Stop syncing this project"),
            icon: <RefreshCwOff aria-hidden />,
            run: onUnlink,
          },
        ]
      : [
          {
            label: t("Sync this project to your account"),
            icon: <RefreshCw aria-hidden />,
            run: onLink,
          },
        ];
  const card = {
    account: account && { ...account, photo: account.image },
    plan: account?.plan,
    loadUsage,
    note: syncs
      ? linked
        ? t("This project syncs with your account.")
        : t("This project is only on this computer.")
      : undefined,
    actions,
    onManage,
    onUpgrade,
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
