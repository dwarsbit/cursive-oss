import type { DocStore, Kept } from "@scholarkit/small-app";
import type { ComponentType, ReactNode } from "react";

/** One of the pictures a document can show on the page, such as the tree or the rules. */
export interface Part {
  id: string;
  name: string;
  /** The file: the picture, with the document it was made from inside. */
  file: () => Promise<string>;
}

/** What the dialog says about a kind of document. */
export interface Titles {
  /** "New grammar" */
  made: string;
  /** "Edit grammar" */
  edited: string;
}

/** A small app's screens, as the dialog shows them. Each is loaded once someone opens it. */
export interface WorkKit<Doc extends AnyDoc = AnyDoc> {
  /** The class that holds the look of its screens. */
  className: string;
  /** The end of its files' names. */
  ending: string;
  read: (value: unknown) => Doc | null;
  /** The document in a saved picture, and which of its pictures that is. */
  open: (svg: string) => { doc: Doc; part: string | null } | null;
  make: (kind: string) => Doc;
  /** Opens a file of the app itself, dropped on the page to start something new. */
  drop: (file: File, add: (doc: Doc) => void) => Promise<void>;
  titles: (doc: Doc) => Titles;
  /** Whether a document only shows how another one was made. */
  isStep: (doc: Doc) => boolean;
  /** Undo works in text fields too: every field is part of the document. */
  undoInFields: boolean;
  Store: ComponentType<{ store: DocStore<Doc>; children: ReactNode }>;
  /** The page to start something new. */
  Start: ComponentType;
  /** The ways to look at a document, and the one to show when `chosen` is. */
  views: (
    doc: Doc,
    chosen: string | null,
  ) => { all: Array<{ id: string; name: string }>; now: string };
  /** The document in one of its views. */
  Screen: ComponentType<{ doc: Doc; view: string; onView: (view: string) => void }>;
  useParts: (doc: Doc) => Part[];
  /** The same without waiting for what is still being worked out. */
  partsOf: (doc: Doc) => Part[];
}

/** A document of any small app, for the dialog around it. */
export type AnyDoc = Kept & { kind: string; name: string };

/** The dialog hands a kit only documents that it made itself, so their kind doesn't matter to it. */
export const kitOf = <Doc extends AnyDoc>(kit: WorkKit<Doc>): WorkKit =>
  kit as unknown as WorkKit;
