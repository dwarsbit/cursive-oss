import { t } from "@scholarkit/i18n";
import { IconButton } from "@scholarkit/small-app";
import { Maximize, Minus, Plus } from "lucide-react";

export function ZoomButtons({
  onZoom,
  onFit,
}: {
  onZoom: (by: number) => void;
  onFit: () => void;
}) {
  return (
    <div className="zoom">
      <IconButton label={t("Zoom out")} onClick={() => onZoom(1 / 1.25)}>
        <Minus aria-hidden />
      </IconButton>
      <IconButton label={t("Fit the drawing")} onClick={onFit}>
        <Maximize aria-hidden />
      </IconButton>
      <IconButton label={t("Zoom in")} onClick={() => onZoom(1.25)}>
        <Plus aria-hidden />
      </IconButton>
    </div>
  );
}
