import { useEffect, useState } from "react";
import type { Server } from "@/lib/server";
import type { PosterSite } from "./qr";

/**
 * The project's site, for a poster's QR code: its address, or the one
 * its first publish gives it. Null without an account or a project on the
 * server. Loaded again when `again` changes, such as after publishing.
 */
export function usePosterSite(
  server: Server | null,
  projectId: string | null,
  again?: unknown,
): PosterSite | null {
  const [site, setSite] = useState<PosterSite | null>(null);
  useEffect(() => {
    if (!server || !projectId) return;
    let current = true;
    server.site(projectId).then(
      (state) => {
        if (!current) return;
        setSite({
          url: state.site?.url ?? `${state.baseUrl}${state.suggestedSlug}/`,
          published: state.site !== null,
        });
      },
      () => current && setSite(null),
    );
    return () => {
      current = false;
    };
  }, [server, projectId, again]);
  return server && projectId ? site : null;
}
