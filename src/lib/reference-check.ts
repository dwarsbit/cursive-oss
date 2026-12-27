/**
 * The reference check in Cursive: the works its pages refer to, as
 * `@scholarkit/assistant` checks them, and what a page's reference becomes
 * when the person takes a DOI or a published version.
 */

import { isPreprint, type CheckedWork, type Proposal } from "@scholarkit/assistant";
import { paperIds } from "@scholarkit/editor/references/paper-marks";
import {
  familyName,
  pageReferences,
  type Reference,
} from "@scholarkit/editor/references/reference";
import { readPage } from "@scholarkit/editor/lib/page-file";

/** A reference as a page keeps it: the same work is copied into each page that cites it. */
export interface PageReference {
  path: string;
  key: string;
}

/** A work the project refers to, with every copy of its reference. */
export interface ProjectWork extends CheckedWork {
  copies: PageReference[];
}

const KINDS: Partial<Record<Reference["type"], CheckedWork["kind"]>> = {
  article: "article",
  conference: "article",
  book: "book",
  chapter: "chapter",
};

export function checkedReference(ref: Reference): Omit<CheckedWork, "id"> {
  const first = ref.author[0] ?? ref.editor[0] ?? "";
  const author = first ? familyName(first) : "";
  const work = {
    title: ref.title,
    about: [author, ref.year, ref.container].filter(Boolean).join(" · "),
    label: [author, ref.year].filter(Boolean).join(" ") || `@${ref.key}`,
    author,
    year: ref.year,
    // A working paper says what it is in its number, "NBER Working Paper 27594".
    container:
      ref.container || (ref.type === "report" ? ref.genre || ref.publisher : ""),
    ...paperIds(ref),
    kind: KINDS[ref.type] ?? ("" as const),
  };
  return work;
}

/** What makes two references the same work: its ID, or else its title, author and year. */
const identityOf = (work: Omit<CheckedWork, "id">) =>
  (work.doi || work.arxiv || [work.title, work.author, work.year].join("|"))
    .toLowerCase()
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//, "");

/** The works of these pages, each once. */
export function projectWorks(pages: { path: string; refs: Reference[] }[]) {
  const works = new Map<string, ProjectWork>();
  for (const { path, refs } of pages)
    for (const ref of refs) {
      const work = checkedReference(ref);
      const id = identityOf(work);
      const known = works.get(id);
      if (known) known.copies.push({ path, key: ref.key });
      else works.set(id, { ...work, id, copies: [{ path, key: ref.key }] });
    }
  return [...works.values()];
}

// Only the page someone types in changes, so the others aren't read again at every key.
const read = new Map<string, { source: string; refs: Reference[] }>();

/** The references of a page's file. */
export function referencesOf(path: string, source: string): Reference[] {
  const last = read.get(path);
  if (last?.source === source) return last.refs;
  const refs = source.includes("bibliography")
    ? pageReferences(readPage(source).markdown)
    : [];
  read.set(path, { source, refs });
  return refs;
}

const isArxiv = (url: string) => /\barxiv\.org\//i.test(url);

/**
 * A reference with what was found. Its key stays, so the citations keep
 * working, and so do the title, the authors and the link to its binder.
 */
export function withFound(ref: Reference, { kind, version }: Proposal): Reference {
  if (kind === "doi") return { ...ref, doi: version.doi };
  return {
    ...ref,
    type:
      version.type === "book" ||
      version.type === "chapter" ||
      version.type === "conference"
        ? version.type
        : "article",
    year: version.year || ref.year,
    container: version.container,
    volume: version.volume,
    issue: version.issue,
    pages: version.pages,
    publisher: version.publisher,
    doi: version.doi,
    // The preprint's address and its report number are not the published version's.
    url:
      isArxiv(ref.url) || isPreprint({ ...checkedReference(ref), id: "" })
        ? ""
        : ref.url,
    genre: "",
  };
}
