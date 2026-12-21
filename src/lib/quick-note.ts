import { readPage, writePage } from "@scholarkit/editor/lib/page-file";
import { ATTACHMENTS } from "@scholarkit/editor/lib/paths";
import { t } from "@scholarkit/i18n";
import { fileNameFor, freePath, type Project } from "./project";
import { pageKind, recentPages, titleOf } from "./phone";

/** Where a quick note goes: a new page in a folder ("" for the top), or the end of a page. */
export type NoteTarget =
  { kind: "new"; folder: string } | { kind: "page"; path: string };

export interface NoteChoice {
  /** A key for the choice, kept for the next note. */
  value: string;
  label: string;
  target: NoteTarget;
}

const valueOf = (target: NoteTarget) =>
  target.kind === "new" ? `new:${target.folder}` : `page:${target.path}`;

/**
 * Where a quick note can go: a new page at the top or in a folder, or the end of a page opened
 * lately. Slides, posters, quizzes and databases take no notes.
 */
export function noteChoices(id: string, project: Project): NoteChoice[] {
  const choice = (target: NoteTarget, label: string): NoteChoice => ({
    value: valueOf(target),
    label,
    target,
  });
  const folders = project.folders
    .filter((folder) => folder !== ATTACHMENTS && !folder.startsWith(`${ATTACHMENTS}/`))
    .sort((a, b) => a.localeCompare(b));
  const pages = recentPages(id, project.pages)
    .map((entry) => entry.path)
    .filter((path) => pageKind(project.pages[path] ?? "") === "page")
    .slice(0, 8);
  return [
    choice({ kind: "new", folder: "" }, t("New page")),
    ...folders.map((folder) =>
      choice(
        { kind: "new", folder },
        t("New page in {folder}", { folder: folder.split("/").join(" / ") }),
      ),
    ),
    ...pages.map((path) =>
      choice(
        { kind: "page", path },
        t("End of {page}", { page: titleOf(path, project.pages[path]) }),
      ),
    ),
  ];
}

/** The note's title: the one typed, or the first line of the text. */
export function noteTitle(title: string, text: string): string {
  const typed = title.trim();
  if (typed) return typed;
  const first = text.trim().split("\n")[0]?.trim() ?? "";
  return first.length > 60 ? `${first.slice(0, 59).trimEnd()}…` : first;
}

/**
 * The page a quick note writes: a new page with the note, or the page it goes at the end of,
 * under its title as a heading. Null when the page to add to is gone.
 */
export function writeNote(
  project: Project,
  target: NoteTarget,
  title: string,
  text: string,
): { path: string; source: string } | null {
  const body = text.trim();
  if (target.kind === "new") {
    const heading = noteTitle(title, body);
    const path = freePath(
      project,
      target.folder,
      heading ? fileNameFor(heading) : t("Untitled"),
      ".md",
    );
    // The first line names the page when no title was typed, unless it is too long to.
    const lines = body.split("\n");
    const named = !title.trim() && (lines[0]?.trim().length ?? 0) <= 60;
    const markdown = named ? lines.slice(1).join("\n").trim() : body;
    return {
      path,
      source: writePage({ title: heading, properties: "", markdown }),
    };
  }
  const before = project.pages[target.path];
  if (before === undefined) return null;
  const page = readPage(before);
  const added = [title.trim() ? `## ${title.trim()}` : "", body]
    .filter(Boolean)
    .join("\n\n");
  const markdown = page.markdown.trimEnd()
    ? `${page.markdown.trimEnd()}\n\n${added}\n`
    : `${added}\n`;
  return { path: target.path, source: writePage({ ...page, markdown }) };
}

/** Where the last note went, per project, for the next one. */
const lastKey = (id: string) => `cursive.phone.note-to.${id}`;

export function lastChoice(id: string): string | null {
  try {
    return localStorage.getItem(lastKey(id));
  } catch {
    return null;
  }
}

export function keepChoice(id: string, value: string): void {
  try {
    localStorage.setItem(lastKey(id), value);
  } catch {
    // Without storage, the next note starts at New page.
  }
}
