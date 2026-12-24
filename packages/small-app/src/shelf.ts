import { useSyncExternalStore, type ReactNode } from "react";

export interface Kept {
  id: string;
}

/** Where a document is in a project, for someone who saved it there or opened it from there. */
export type Home<Place> = Place & {
  /** What the document was then, to see whether it changed since. */
  mark: string;
};

/** The open documents, and the one on screen; null is the page to start something new. */
export interface Shelf<Doc extends Kept, Place = never> {
  docs: Doc[];
  open: string | null;
  /** The places of the documents that are in a project, by the document's id. */
  homes: Readonly<Record<string, Home<Place>>>;
}

/** What the screens of an app need of the documents, wherever these are kept. */
export interface DocStore<Doc extends Kept> {
  useShelf: () => { docs: readonly Doc[] };
  /** Adds a document and shows it. */
  add: (doc: Doc) => void;
  /** Changes with the same key are one step to undo. */
  change: (doc: Doc, key?: string) => void;
  /** Changes a document without a step to undo: for what it shows rather than what it is. */
  replace: (doc: Doc) => void;
  undo: (id: string) => void;
  redo: (id: string) => void;
  /** Shown beside what a document is: the project it is saved in. */
  saved?: (doc: Doc) => ReactNode;
}

interface History<Doc> {
  past: Doc[];
  future: Doc[];
  /** Changes with the same key are one step back, such as a drag or typing in a field. */
  key: string | undefined;
}

export interface ShelfOptions<Doc, Place> {
  /** Where the documents are in local storage; without it they are gone with the page. */
  storageKey?: string;
  /** Makes a document of what was kept, whoever changed it; null when that is no document. */
  read: (value: unknown) => Doc | null;
  /** Reads the document in a link. */
  fromLink?: (packed: string) => Doc | null;
  /** Reads a document's place in a project; null when it is none. */
  readPlace?: (value: unknown) => Place | null;
}

const MOST_STEPS = 200;
const LINK = "#doc=";

/** The address of this page with a whole document in it. */
export const linkTo = (packed: string) =>
  `${window.location.origin}${window.location.pathname}${LINK}${packed}`;

/**
 * An app's open documents, kept in this browser. Closing the page and coming back shows them as
 * they were. The ones saved to a project are here too, with their place in it.
 */
export function createShelf<Doc extends Kept, Place extends object = never>({
  storageKey,
  read,
  fromLink = () => null,
  readPlace = () => null,
}: ShelfOptions<Doc, Place>) {
  const listeners = new Set<() => void>();
  const histories = new Map<string, History<Doc>>();
  let shelf = readShelf(kept());
  let unsaved: number | undefined;
  let onSaveFailed: () => void = () => {};

  function kept(): string | null {
    if (!storageKey) return null;
    try {
      return localStorage.getItem(storageKey);
    } catch {
      // Storage is off in this browser: it works until the page closes.
      return null;
    }
  }

  function readShelf(text: string | null): Shelf<Doc, Place> {
    let value: unknown;
    try {
      value = JSON.parse(text ?? "null");
    } catch {
      value = null;
    }
    const { docs, open, homes } = (value ?? {}) as Record<string, unknown>;
    const found = (Array.isArray(docs) ? docs : []).map(read);
    const shown = typeof open === "number" ? found[open] : null;
    const places: Record<string, Home<Place>> = {};
    found.forEach((doc, i) => {
      const at = Array.isArray(homes) ? readHome(homes[i]) : null;
      if (doc && at) places[doc.id] = at;
    });
    return {
      docs: found.filter((doc) => doc !== null),
      open: shown?.id ?? null,
      homes: places,
    };
  }

  function readHome(value: unknown): Home<Place> | null {
    const { mark } = (value ?? {}) as { mark?: unknown };
    const place = readPlace(value);
    return place && typeof mark === "string" ? { ...place, mark } : null;
  }

  /** A short mark of what a document is, apart from its id. */
  function markOf(doc: Doc): string {
    // FNV-1a: only a change has to show, nobody has to be kept from faking one.
    let hash = 0x811c9dc5;
    // Read as it will be after a reload, which can put its fields in another order.
    const text = JSON.stringify({ ...read(doc), id: "" });
    for (let i = 0; i < text.length; i++)
      hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
    return `${text.length}-${(hash >>> 0).toString(36)}`;
  }

  function save() {
    window.clearTimeout(unsaved);
    unsaved = undefined;
    if (!storageKey) return;
    const open = shelf.docs.findIndex((doc) => doc.id === shelf.open);
    try {
      const homes = shelf.docs.map(({ id }) => shelf.homes[id] ?? null);
      localStorage.setItem(
        storageKey,
        JSON.stringify({ docs: shelf.docs, open, homes }),
      );
    } catch {
      onSaveFailed();
    }
  }

  const tell = () => {
    for (const listener of listeners) listener();
  };

  function set(next: Shelf<Doc, Place>) {
    shelf = next;
    if (storageKey) unsaved ??= window.setTimeout(save, 400);
    tell();
  }

  /** Keeps the documents, and calls back when the browser refuses to. */
  function startSaving(failed: () => void): () => void {
    onSaveFailed = failed;
    const now = () => {
      if (unsaved !== undefined) save();
    };
    // Another tab of the browser changed them: take those over, unless this one is in use.
    const other = (event: StorageEvent) => {
      if (event.key !== storageKey || document.visibilityState === "visible") return;
      shelf = readShelf(event.newValue);
      histories.clear();
      tell();
    };
    window.addEventListener("pagehide", now);
    document.addEventListener("visibilitychange", now);
    window.addEventListener("storage", other);
    return () => {
      window.removeEventListener("pagehide", now);
      document.removeEventListener("visibilitychange", now);
      window.removeEventListener("storage", other);
    };
  }

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const useShelf = () => useSyncExternalStore(subscribe, () => shelf);

  const shelfNow = () => shelf;

  const home = (id: string): Home<Place> | undefined => shelf.homes[id];

  /** Whether a document changed after it was saved to its project. */
  const isChanged = (doc: Doc): boolean => {
    const at = home(doc.id);
    return at !== undefined && at.mark !== markOf(doc);
  };

  const setHome = (doc: Doc, at: Place) =>
    set({
      ...shelf,
      homes: { ...shelf.homes, [doc.id]: { ...at, mark: markOf(doc) } },
    });

  const show = (id: string | null) => set({ ...shelf, open: id });

  /** Adds a document after the one on screen, and shows it. */
  function add(doc: Doc) {
    const at = shelf.docs.findIndex(({ id }) => id === shelf.open);
    const docs = [...shelf.docs];
    docs.splice(at < 0 ? docs.length : at + 1, 0, doc);
    set({ ...shelf, docs, open: doc.id });
  }

  /** Closes a document, which is also where it was kept. Returns how to get it back. */
  function close(id: string): () => void {
    const { open } = shelf;
    const at = shelf.docs.findIndex((doc) => doc.id === id);
    const closed = shelf.docs[at];
    if (!closed) return () => {};
    const docs = shelf.docs.filter((doc) => doc.id !== id);
    const next = docs[Math.min(at, docs.length - 1)]?.id ?? null;
    // Its place in a project stays known, for when it comes back.
    set({ ...shelf, docs, open: open === id ? next : open });
    return () => {
      const back = [...shelf.docs];
      back.splice(Math.min(at, back.length), 0, closed);
      set({ ...shelf, docs: back, open });
    };
  }

  /** Changes a document without a step to undo: for what it shows rather than what it is. */
  const replace = (doc: Doc) =>
    set({
      ...shelf,
      docs: shelf.docs.map((old) => (old.id === doc.id ? doc : old)),
    });

  function change(doc: Doc, key?: string) {
    const before = shelf.docs.find(({ id }) => id === doc.id);
    if (!before || before === doc) return;
    const history = histories.get(doc.id) ?? { past: [], future: [], key: undefined };
    const merged = key !== undefined && history.key === key;
    histories.set(doc.id, {
      past: merged ? history.past : [...history.past, before].slice(-MOST_STEPS),
      future: [],
      key,
    });
    replace(doc);
  }

  const canUndo = (id: string) => (histories.get(id)?.past.length ?? 0) > 0;
  const canRedo = (id: string) => (histories.get(id)?.future.length ?? 0) > 0;

  function undo(id: string) {
    const history = histories.get(id);
    const now = shelf.docs.find((doc) => doc.id === id);
    const back = history?.past.at(-1);
    if (!history || !now || !back) return;
    histories.set(id, {
      past: history.past.slice(0, -1),
      future: [now, ...history.future],
      key: undefined,
    });
    replace(back);
  }

  function redo(id: string) {
    const history = histories.get(id);
    const now = shelf.docs.find((doc) => doc.id === id);
    const [next, ...future] = history?.future ?? [];
    if (!history || !now || !next) return;
    histories.set(id, { past: [...history.past, now], future, key: undefined });
    replace(next);
  }

  /** Opens the document in the page's address, if there is one. False when the link is broken. */
  function openLinked(): boolean {
    const { hash, pathname, search } = window.location;
    if (!hash.startsWith(LINK)) return true;
    const doc = fromLink(hash.slice(LINK.length));
    // The address goes back to normal: the document is in the browser now, and can change.
    window.history.replaceState(null, "", pathname + search);
    if (!doc) return false;
    const text = (own: Doc) => JSON.stringify({ ...own, id: "" });
    const old = shelf.docs.find((other) => text(other) === text(doc));
    if (old) show(old.id);
    else add(doc);
    return true;
  }

  return {
    useShelf,
    shelfNow,
    startSaving,
    /** Keeps the documents right away, before the page is left. */
    keepNow: save,
    home,
    isChanged,
    setHome,
    show,
    add,
    close,
    change,
    replace,
    canUndo,
    canRedo,
    undo,
    redo,
    openLinked,
  };
}
