import { readPage } from "@scholarkit/editor/lib/page-file";
import { isDatabase } from "@scholarkit/editor/lib/database";
import { formatDate, formatRelative, t } from "@scholarkit/i18n";
import { isPresentation, readDeck } from "@/slides/deck";
import { isPoster } from "@/posters/poster";
import { baseName, parentOf, type Project, type TreeNode } from "./project";

/**
 * What a page is, as the phone shows it: a page of notes, which the phone writes in, or one it
 * shows but leaves to the computer (slides, a poster), or a database or a quiz, which it marks.
 */
export type PageKind = "page" | "slides" | "poster" | "database" | "quiz";

/** A quiz or an assignment in the page: a fenced block the tutorial blocks read. */
const QUIZ = /^ {0,3}(`{3,}|~{3,})[ \t]*(quiz|assignment)\b/m;

export function pageKind(source: string): PageKind {
  if (isDatabase(source)) return "database";
  const page = readPage(source);
  if (isPresentation(page)) return "slides";
  if (isPoster(page)) return "poster";
  if (QUIZ.test(page.markdown)) return "quiz";
  return "page";
}

/** The word the list shows after a page that isn't plain notes. */
export function kindLabel(kind: PageKind): string | null {
  switch (kind) {
    case "slides":
      return t("Slides");
    case "poster":
      return t("Poster");
    case "database":
      return t("Database");
    case "quiz":
      return t("Quiz");
    default:
      return null;
  }
}

/** How many slides a presentation has. */
export const slideCount = (source: string) =>
  readDeck(readPage(source).markdown).length;

/** A page's title, or "Untitled". */
export const titleOf = (path: string, source: string | undefined) =>
  (source === undefined ? "" : readPage(source).title.trim()) ||
  baseName(path).replace(/\.md$/i, "") ||
  t("Untitled");

/** "Lectures / Week 3: Kant": the folders above the page, and the page. */
export function crumbsOf(path: string, source: string | undefined): string {
  const folders = parentOf(path).split("/").filter(Boolean);
  return [...folders, titleOf(path, source)].join(" / ");
}

/** The number of pages in a folder of the tree, the ones in its folders too. */
export function pagesIn(node: TreeNode): number {
  return node.children.reduce(
    (count, child) => count + (child.kind === "page" ? 1 : 0) + pagesIn(child),
    0,
  );
}

/** Words to search by, lowercase and without accents. */
const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * The pages that match a search: every word in the title or the text. Pages whose title matches
 * come first, then the others, each by title.
 */
export function searchPages(project: Project, query: string): string[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const found: Array<{ path: string; title: string; inTitle: boolean }> = [];
  for (const [path, source] of Object.entries(project.pages)) {
    const title = titleOf(path, source);
    const folded = fold(title);
    const text = `${folded} ${fold(readPage(source).markdown)}`;
    if (!words.every((word) => text.includes(word))) continue;
    found.push({ path, title, inTitle: words.every((word) => folded.includes(word)) });
  }
  return found
    .sort(
      (a, b) => Number(b.inTitle) - Number(a.inTitle) || a.title.localeCompare(b.title),
    )
    .map((entry) => entry.path);
}

/** A page opened or written in on this phone, and when. */
export interface Recent {
  path: string;
  at: number;
  /** Written in, not only opened. */
  edited?: boolean;
}

/** The most pages Recent keeps. */
const RECENT_LIMIT = 30;

const recentKey = (project: string) => `cursive.phone.recent.${project}`;

/** The pages opened on this phone, the last first, the ones still in the project. */
export function recentPages(project: string, pages: Record<string, string>): Recent[] {
  let kept: Recent[];
  try {
    kept = JSON.parse(localStorage.getItem(recentKey(project)) ?? "[]") as Recent[];
  } catch {
    kept = [];
  }
  return Array.isArray(kept)
    ? kept.filter((entry) => typeof entry?.path === "string" && entry.path in pages)
    : [];
}

/** Notes that a page was opened, or written in, now. */
export function noteRecent(
  project: string,
  path: string,
  edited = false,
  now = Date.now(),
): void {
  let kept: Recent[];
  try {
    kept = JSON.parse(localStorage.getItem(recentKey(project)) ?? "[]") as Recent[];
    if (!Array.isArray(kept)) kept = [];
  } catch {
    kept = [];
  }
  const before = kept.find((entry) => entry.path === path);
  const next: Recent = { path, at: now, edited: edited || before?.edited };
  const list = [next, ...kept.filter((entry) => entry.path !== path)].slice(
    0,
    RECENT_LIMIT,
  );
  try {
    localStorage.setItem(recentKey(project), JSON.stringify(list));
  } catch {
    // Recent starts again next time.
  }
}

/** Takes a page that moved or went out of Recent. */
export function renameRecent(project: string, from: string, to: string | null): void {
  try {
    const kept = JSON.parse(
      localStorage.getItem(recentKey(project)) ?? "[]",
    ) as Recent[];
    if (!Array.isArray(kept)) return;
    const next = kept.flatMap((entry) =>
      entry.path !== from ? [entry] : to ? [{ ...entry, path: to }] : [],
    );
    localStorage.setItem(recentKey(project), JSON.stringify(next));
  } catch {
    // Nothing kept.
  }
}

/** "5 min ago", "yesterday", "Monday", "3 Dec": when, as the end of "Edited …". */
export function whenLabel(at: number, now = Date.now()): string {
  const minutes = Math.round((now - at) / 60_000);
  if (minutes < 1) return t("just now");
  if (minutes < 60) return formatRelative(-minutes, "minute", { style: "short" });
  const then = new Date(at);
  const today = new Date(now);
  const days = Math.round(
    (new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() -
      new Date(then.getFullYear(), then.getMonth(), then.getDate()).getTime()) /
      86_400_000,
  );
  if (days === 0)
    return formatRelative(-Math.round(minutes / 60), "hour", { style: "short" });
  if (days === 1) return t("yesterday");
  if (days < 7) return formatDate(then, { weekday: "long" });
  return formatDate(then, {
    day: "numeric",
    month: "short",
    ...(then.getFullYear() === today.getFullYear() ? {} : { year: "numeric" }),
  });
}

/** What a recent page's line says: "Edited 10 min ago", "Opened yesterday". */
export function recentLine(entry: Recent, now = Date.now()): string {
  const when = whenLabel(entry.at, now);
  return entry.edited ? t("Edited {when}", { when }) : t("Opened {when}", { when });
}

/**
 * The blocks a phone adds and edits: text, headings, lists, to-dos, quotes, callouts, toggles,
 * dividers, photos, links to pages and citations. Slides, quizzes, maps, tables, databases and
 * posters show on the phone and are edited on a computer or in the browser.
 */
export const PHONE_BLOCKS = new Set([
  "text",
  "heading-1",
  "heading-2",
  "heading-3",
  "bulleted-list",
  "numbered-list",
  "to-do",
  "quote",
  "callout",
  "toggle",
  "divider",
  "image",
  "page-link",
  "citation",
]);

/** Whether the phone's slash menu offers a block. */
export function phoneOffers(item: { id: string }): boolean {
  return PHONE_BLOCKS.has(item.id);
}

/** Whether a page of this kind is written in on the phone, or only read there. */
export function writableOnPhone(kind: PageKind): boolean {
  return kind === "page";
}
