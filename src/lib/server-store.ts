import * as Y from "yjs";
import type { Project, ProjectStore } from "./project";
import { mediaType } from "@scholarkit/editor/lib/file-types";
import {
  diffPages,
  LAYOUT,
  readAssets,
  readPages,
  removeFromDoc,
  renameInDoc,
  writeAsset,
  writeDocPage,
  type AssetRef,
  type PageChange,
} from "@scholarkit/editor/lib/project-doc";
import { browserSaveFile, type Server, type ServerProject } from "./server";
import {
  connectToServer,
  sha256,
  type Connect,
  type Connection,
  type Presence,
} from "@scholarkit/editor/lib/sync";
import { distinctSnapshots, type PageHistory, type PageSnapshot } from "./page-history";
import { t } from "@scholarkit/i18n";

/** How many of the server's snapshots a page's history looks through. */
const ACCOUNT_SNAPSHOTS = 40;

export {
  connectToServer,
  sha256,
  type Connect,
  type Connection,
  type Presence,
} from "@scholarkit/editor/lib/sync";

/**
 * Where the window shows a project's files from, by their hash. In the browser, the server's
 * address, which the session cookie opens; on the phone, a copy the app fetched with the
 * account's token and keeps (`components/Mobile.tsx`).
 */
export interface AssetSource {
  /** An address the window can show the file from, or null when it can't be had now. */
  url(ref: AssetRef): Promise<string | null>;
}

const assetPath = (id: string, ref: AssetRef) =>
  `/api/projects/${encodeURIComponent(id)}/assets/${ref.hash}`;

/** The server's own addresses: the browser sends the session cookie with them. */
export const sameOriginAssets = (id: string): AssetSource => ({
  url: async (ref) => assetPath(id, ref),
});

/** The project's name and whether this account can change it, as the server says. */
export type ProjectInfo = Pick<ServerProject, "name" | "writable">;

/**
 * A project in the account, open in the browser: the project's
 * document, kept in step with the server while the page is open. What
 * is typed here reaches other windows as it is typed, and their
 * changes arrive through `subscribe`.
 */
export function serverStore(
  server: Server,
  id: string,
  {
    connect = connectToServer,
    assets = sameOriginAssets(id),
    info = () => server.project(id),
  }: {
    connect?: Connect;
    assets?: AssetSource;
    /** The project's name and role; the phone keeps the last answer for when it's offline. */
    info?: () => Promise<ProjectInfo>;
  } = {},
): ProjectStore & {
  /** Whether everything typed has reached the server. */
  saved(): boolean;
  /** Tells the listener when that changes; call what it returns to stop. */
  onSaved(listener: () => void): () => void;
  /** Called when the server lets this window in anew, as after your role changed. */
  onAccess(listener: () => void): void;
  /** Gives who else has the project open, once the project is loaded. */
  withPresence(listener: (presence: Presence) => void): void;
  close(): void;
} {
  const doc = new Y.Doc();
  const LOCAL = "cursive";
  const listeners = new Set<(changes: PageChange[]) => void>();
  const fileListeners = new Set<(files: string[]) => void>();
  // The files as the app last saw them.
  let seenFiles: Record<string, AssetRef> = {};
  let connection: Connection | null = null;
  let closed = false;
  // The pages as the app last saw them.
  let seen: Record<string, string> = {};
  // Empty folders live in this window only: the document keeps pages.
  let folders: string[] = [];
  const savedListeners = new Set<() => void>();
  const accessListeners = new Set<() => void>();
  const presenceListeners = new Set<(presence: Presence) => void>();

  doc.on("update", (_update: Uint8Array, origin: unknown) => {
    const pages = readPages(doc);
    const changes = origin === LOCAL ? [] : diffPages(seen, pages);
    seen = pages;
    if (changes.length > 0) listeners.forEach((listener) => listener(changes));
    const files = readAssets(doc);
    const changed =
      Object.keys(files).length !== Object.keys(seenFiles).length ||
      Object.entries(files).some(([path, ref]) => seenFiles[path]?.hash !== ref.hash);
    seenFiles = files;
    if (changed && origin !== LOCAL) {
      const list = Object.keys(files).sort();
      fileListeners.forEach((listener) => listener(list));
    }
  });

  const change = (work: () => void) => {
    doc.transact(work, LOCAL);
    return Promise.resolve();
  };

  // The snapshots the server keeps of the whole project, read once each.
  const snapshots = new Map<string, Promise<Record<string, string>>>();
  const snapshotPages = (snapshotId: string) => {
    let found = snapshots.get(snapshotId);
    if (!found) {
      found = server.snapshot(id, snapshotId);
      found.catch(() => snapshots.delete(snapshotId));
      snapshots.set(snapshotId, found);
    }
    return found;
  };
  const history: PageHistory = {
    list: async (path) => {
      const list = (await server.history(id)).slice(0, ACCOUNT_SNAPSHOTS);
      const found: PageSnapshot[] = [];
      // A few at a time, so a long history doesn't hold up the server.
      for (let at = 0; at < list.length; at += 4) {
        const batch = list.slice(at, at + 4);
        const pages = await Promise.all(batch.map((item) => snapshotPages(item.id)));
        batch.forEach((item, index) => {
          const source = pages[index][path];
          if (source !== undefined) {
            found.push({ id: item.id, at: Date.parse(item.createdAt), source });
          }
        });
      }
      return distinctSnapshots(found);
    },
    restore: (path, snapshot) => server.restore(id, snapshot.id, [path]),
  };

  return {
    place: "account",
    history,
    load: async (): Promise<Project> => {
      const [project, opened] = await Promise.all([info(), connect(id, doc)]);
      if (closed) {
        opened.close();
        throw new Error(t("The project was closed."));
      }
      connection = opened;
      opened.onUnsynced(() => savedListeners.forEach((listener) => listener()));
      opened.onAuthenticated?.(() => accessListeners.forEach((listener) => listener()));
      const presence = opened.presence;
      if (presence) presenceListeners.forEach((listener) => listener(presence));
      if (project.writable && doc.getMap("meta").get("layout") === undefined) {
        doc.transact(() => doc.getMap("meta").set("layout", LAYOUT), LOCAL);
      }
      seen = readPages(doc);
      seenFiles = readAssets(doc);
      return {
        name: project.name,
        folders,
        pages: { ...seen },
        files: Object.keys(seenFiles).sort(),
      };
    },
    onFiles: (listener) => {
      fileListeners.add(listener);
      return () => fileListeners.delete(listener);
    },
    writeFile: async (path, data) => {
      const bytes = new Uint8Array(await data.arrayBuffer());
      const type = data.type || mediaType(path);
      const hash = await sha256(bytes);
      // The bytes go first, so every file the document names can be fetched.
      await server.uploadAsset(id, hash, bytes, type);
      await change(() => writeAsset(doc, path, { hash, size: bytes.length, type }));
    },
    fileUrl: async (path) => {
      const ref = readAssets(doc)[path];
      return ref ? assets.url(ref) : null;
    },
    openFile: async (path) => {
      const ref = readAssets(doc)[path];
      if (ref)
        await browserSaveFile(
          assetPath(id, ref),
          path.slice(path.lastIndexOf("/") + 1),
        );
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    writePage: (path, source) => change(() => writeDocPage(doc, path, source)),
    createFolder: async (path) => {
      if (!folders.includes(path)) folders = [...folders, path];
    },
    rename: (from, to) => {
      folders = folders.map((folder) =>
        folder === from
          ? to
          : folder.startsWith(`${from}/`)
            ? to + folder.slice(from.length)
            : folder,
      );
      return change(() => renameInDoc(doc, from, to));
    },
    remove: (path) => {
      folders = folders.filter(
        (folder) => folder !== path && !folder.startsWith(`${path}/`),
      );
      return change(() => removeFromDoc(doc, path));
    },
    saved: () => (connection?.unsynced() ?? 0) === 0,
    onSaved: (listener) => {
      savedListeners.add(listener);
      return () => void savedListeners.delete(listener);
    },
    onAccess: (listener) => void accessListeners.add(listener),
    withPresence: (listener) => {
      if (connection?.presence) listener(connection.presence);
      else presenceListeners.add(listener);
    },
    close: () => {
      closed = true;
      connection?.close();
      doc.destroy();
    },
  };
}
