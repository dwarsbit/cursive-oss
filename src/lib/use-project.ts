import { useCallback, useEffect, useRef, useState } from "react";
import { messageOf } from "@scholarkit/editor/components/Dialog";
import { applyChanges, freeFilePath, type Project, type ProjectStore } from "./project";

/**
 * A project, open: loaded from the store, with what changes elsewhere coming in, and what is
 * written here going out. The phone's screens read it; the desktop and browser app keep their
 * own in `App.tsx`.
 */
export function useProject(store: ProjectStore): {
  /** Null until it is loaded. */
  project: Project | null;
  /** Why it didn't load, or why the last change wasn't saved. */
  problem: string | null;
  /** Writes a page: shown at once, saved in the store. */
  write: (path: string, source: string) => void;
  /** The project now, with what was written a moment ago. */
  current: () => Project | null;
  /** Counts the changes to each page that came from elsewhere, for an editor to take in. */
  remote: Record<string, number>;
  /** Adds files to the project's attachments folder; gives their paths, in the same order. */
  addFiles: (files: File[]) => Promise<string[]>;
} {
  const [project, setProject] = useState<Project | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [remote, setRemote] = useState<Record<string, number>>({});
  const latest = useRef<Project | null>(null);
  const early = useRef<Parameters<typeof applyChanges>[1]>([]);

  const commit = useCallback((next: Project) => {
    latest.current = next;
    setProject(next);
  }, []);
  const current = useCallback(() => latest.current, []);
  const persist = useCallback(
    (work: Promise<void>) =>
      void work.then(
        () => setProblem(null),
        (error: unknown) => setProblem(messageOf(error)),
      ),
    [],
  );

  useEffect(() => {
    let current = true;
    latest.current = null;
    early.current = [];
    // Changes that arrive while it loads are applied once it has.
    const stopPages = store.subscribe?.((changes) => {
      if (!current) return;
      if (!latest.current) {
        early.current.push(...changes);
        return;
      }
      const { project: next, writes } = applyChanges(latest.current, changes);
      commit(next);
      setRemote((counts) => {
        const bumped = { ...counts };
        for (const change of changes)
          bumped[change.path] = (bumped[change.path] ?? 0) + 1;
        return bumped;
      });
      for (const [path, source] of writes) persist(store.writePage(path, source));
    });
    const stopFiles = store.onFiles?.((files) => {
      if (current && latest.current) commit({ ...latest.current, files });
    });
    store.load().then(
      (loaded) => {
        if (!current) return;
        commit(applyChanges(loaded, early.current).project);
        early.current = [];
      },
      (error: unknown) => current && setProblem(messageOf(error)),
    );
    return () => {
      current = false;
      stopPages?.();
      stopFiles?.();
    };
  }, [store, persist, commit]);

  const write = useCallback(
    (path: string, source: string) => {
      const now = latest.current;
      if (!now || now.pages[path] === source) return;
      commit({ ...now, pages: { ...now.pages, [path]: source } });
      persist(store.writePage(path, source));
    },
    [store, persist, commit],
  );

  const addFiles = useCallback(
    async (files: File[]) => {
      const paths: string[] = [];
      if (!store.writeFile) return paths;
      for (const file of files) {
        const now = latest.current;
        if (!now) break;
        const path = freeFilePath(now, fileName(file));
        try {
          await store.writeFile(path, file);
        } catch (error) {
          setProblem(messageOf(error));
          continue;
        }
        const after = latest.current ?? now;
        commit({
          ...after,
          files: [...new Set([...(after.files ?? []), path])].sort(),
        });
        paths.push(path);
      }
      if (paths.length) setProblem(null);
      return paths;
    },
    [store, commit],
  );

  return { project, problem, write, current, remote, addFiles };
}

/** A photo from the camera comes as "image.jpg": it is named by when it was taken. */
export function fileName(file: File, now = new Date()): string {
  if (file.name && !/^image\.\w+$/i.test(file.name)) return file.name;
  const stamp = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 19)
    .replace("T", " ")
    .replace(/:/g, ".");
  const dot = file.name.lastIndexOf(".");
  const extension =
    dot > 0 ? file.name.slice(dot) : file.type === "image/png" ? ".png" : ".jpg";
  return `Photo ${stamp}${extension}`;
}
