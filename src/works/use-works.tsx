import { t } from "@scholarkit/i18n";
import type { WorkRequest } from "@scholarkit/editor/editor/blocks";
import type { MadePicture } from "@scholarkit/editor/lib/workspace";
import { madeIn } from "@scholarkit/account-menu/work";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { WorkKit } from "./kit";
import { WorkDialog, type Picture } from "./WorkDialog";

/** What the dialog needs from the project. */
export interface WorkFiles {
  /** A picture's file, as text. Rejects when it can't be read. */
  read: (path: string) => Promise<string>;
  /** Keeps a picture: at `path`, or as a new file called `name`. Gives its path. */
  save: (path: string | null, svg: string, name: string) => Promise<string>;
  /** The first name of someone else who has the picture open now. */
  editing: (path: string) => string | null;
  /** Tells the others which picture is open here; null once it closes. */
  onEditing: (path: string | null) => void;
  /** It couldn't be opened. */
  onProblem: (message: string) => void;
}

type App = WorkRequest["app"];

// The screens and their engines are only loaded once someone opens them.
const KITS: Record<App, () => Promise<WorkKit>> = {
  automata: () => import("./automata").then(({ kit }) => kit),
  logic: () => import("./logic").then(({ kit }) => kit),
};

const NAMES: Record<App, string> = { automata: "Automata", logic: "Logic" };

/** The app whose dialog opens a picture; null for every other file. */
export function dialogFor(path: string): App | null {
  const host = madeIn(path)?.host;
  return host === "automata" || host === "logic" ? host : null;
}

/** "Ends in 01" for `attachments/Ends in 01.automata.svg`. */
const nameOf = (path: string) =>
  path.slice(path.lastIndexOf("/") + 1).replace(/\.\w+\.svg$/i, "");

interface Open {
  /** Null for something new. */
  path: string | null;
  kind?: string;
  /** Null for something new, or while it loads. */
  source: string | null;
  kit: WorkKit | null;
  done: (made: MadePicture[]) => void;
}

/** The dialog of Automata and Logic over a project: how to open it, and the dialog itself. */
export function useWorks(files: WorkFiles): {
  create: (request: WorkRequest) => Promise<MadePicture[]>;
  edit: (path: string) => Promise<MadePicture[]>;
  dialog: ReactNode;
} {
  const [open, setOpen] = useState<Open | null>(null);
  const latest = useRef(files);
  useEffect(() => {
    latest.current = files;
  });
  // What the open picture's file was when it was read, or written from here.
  const known = useRef<string | null>(null);
  // Someone else saved the picture while it was open here: the person has been told once.
  const told = useRef(false);

  const start = useCallback(
    (app: App, path: string | null, kind?: string) =>
      new Promise<MadePicture[]>((done) => {
        known.current = null;
        told.current = false;
        const own: Open = { path, kind, source: null, kit: null, done };
        setOpen(own);
        if (path) latest.current.onEditing(path);
        const failed = (problem: string) => {
          setOpen((now) => {
            if (now?.done !== done) return now;
            latest.current.onProblem(problem);
            if (path) latest.current.onEditing(null);
            return null;
          });
          done([]);
        };
        void (async () => {
          let kit: WorkKit;
          try {
            kit = await KITS[app]();
          } catch {
            return failed(
              t("{app} couldn’t be opened. Check your connection and try again.", {
                app: NAMES[app],
              }),
            );
          }
          let source: string | null = null;
          if (path) {
            source = await latest.current.read(path).catch(() => null);
            if (source === null || !kit.open(source))
              return failed(
                t("{name} can’t be opened. The file may be damaged or gone.", {
                  name: nameOf(path),
                }),
              );
          }
          known.current = source;
          // Closed in the meantime: nothing to show it in.
          setOpen((now) => (now?.done === done ? { ...own, kit, source } : now));
        })();
      }),
    [],
  );
  const create = useCallback(
    ({ app, kind }: WorkRequest) => start(app, null, kind),
    [start],
  );
  const edit = useCallback(
    async (path: string) => {
      const app = dialogFor(path);
      return app ? start(app, path) : [];
    },
    [start],
  );
  if (!open) return { create, edit, dialog: null };

  const { path, kit } = open;
  const save = async (pictures: Picture[]) => {
    const made: MadePicture[] = [];
    for (const { svg, name, first } of pictures) {
      if (path && first) {
        if (!told.current) {
          const now = await files.read(path).catch(() => null);
          if (now !== null && now !== known.current) {
            told.current = true;
            throw new Error(
              t(
                "Someone changed this while you had it open. Save again to replace it.",
              ),
            );
          }
        }
        await files.save(path, svg, name);
        known.current = svg;
      } else
        made.push({
          path: await files.save(null, svg, `${name}${kit!.ending}`),
          name,
        });
    }
    open.done(made);
  };
  const close = () => {
    // After a save this changes nothing: the first answer counts.
    open.done([]);
    setOpen(null);
    if (path) files.onEditing(null);
  };
  return {
    create,
    edit,
    dialog: (
      <WorkDialog
        // Another picture is another dialog.
        key={path ?? open.kind}
        kit={kit}
        source={open.source}
        kind={open.kind}
        editing={path && files.editing(path)}
        onSave={save}
        onClose={close}
      />
    ),
  };
}
