import { ChevronDown, Globe, Sparkles, Upload, Users } from "lucide-react";
import { HEADER_BUTTON } from "@scholarkit/editor/components/Dialog";
import { t } from "@scholarkit/i18n";
import { showMenu, type MenuItem } from "@scholarkit/menu";
import { shortcut } from "@scholarkit/editor/lib/platform";

const ICON = "size-4! text-muted-foreground";

/**
 * Everything that takes a page or the project out of Cursive, under one button in the header.
 * Each action shows only where it can be done; when just one is left, the button does it at once.
 */
export function ShareMenu({
  onShare,
  onPublish,
  onExport,
  onDraft,
}: {
  onShare?: () => void;
  onPublish?: () => void;
  onExport?: () => void;
  onDraft?: () => void;
}) {
  const project: MenuItem[] = [];
  if (onShare) {
    project.push({
      label: t("Share with people…"),
      icon: <Users className={ICON} />,
      onSelect: onShare,
    });
  }
  if (onPublish) {
    project.push({
      label: t("Publish as a site…"),
      icon: <Globe className={ICON} />,
      onSelect: onPublish,
    });
  }
  const page: MenuItem[] = [];
  if (onExport) {
    page.push({
      label: t("Export…"),
      icon: <Upload className={ICON} />,
      shortcut: shortcut("Mod+P"),
      onSelect: onExport,
    });
  }
  if (onDraft) {
    page.push({
      label: t("Draft talk or poster…"),
      icon: <Sparkles className={ICON} />,
      onSelect: onDraft,
    });
  }
  const count = project.length + page.length;
  if (count === 0) return null;

  if (count === 1 && onShare) {
    return (
      <button type="button" className={HEADER_BUTTON} onClick={onShare}>
        <Users className="size-3.5" aria-hidden />
        {t("Share")}
      </button>
    );
  }
  if (count === 1 && onExport) {
    return (
      <button
        type="button"
        className={HEADER_BUTTON}
        title={`${t("Export")} (${shortcut("Mod+P")})`}
        onClick={onExport}
      >
        <Upload className="size-3.5" aria-hidden />
        {t("Export…")}
      </button>
    );
  }

  return (
    <button
      type="button"
      className={HEADER_BUTTON}
      aria-label={t("Share")}
      aria-haspopup="menu"
      onClick={(event) => {
        const { right, bottom } = event.currentTarget.getBoundingClientRect();
        showMenu({
          x: right,
          y: bottom + 4,
          end: true,
          entries:
            project.length && page.length
              ? [...project, "separator", ...page]
              : [...project, ...page],
        });
      }}
    >
      <Users className="size-3.5" aria-hidden />
      <span className="share-label">{t("Share")}</span>
      <ChevronDown className="size-3 text-muted-foreground" aria-hidden />
    </button>
  );
}
