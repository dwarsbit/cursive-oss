import { useMemo } from "react";
import { isShown } from "@scholarkit/features";
import type { SitesHost } from "@scholarkit/editor/lib/workspace";
import type { Server } from "./server";

/** Whether this build puts sites below other sites, and that may show. */
export const hasNesting = __NESTED_SITES__ && isShown("nested-sites");

/** The published sites below a project's, for its Sites block. */
export function sitesHost(
  server: Pick<Server, "sitesBelow">,
  projectId: string,
): SitesHost {
  let last: Awaited<ReturnType<SitesHost["load"]>> | null = null;
  return {
    load: async () => (last = await server.sitesBelow(projectId)),
    last: () => last,
    offered: hasNesting,
  };
}

/** Undefined for a project that isn't in the account: nothing is below it. */
export const useSitesHost = (server: Server | null, projectId?: string | null) =>
  useMemo(
    () => (server && projectId ? sitesHost(server, projectId) : undefined),
    [server, projectId],
  );
