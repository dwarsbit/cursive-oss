export { countWords } from "@scholarkit/editor/lib/page-file";
export type Mode = "visual" | "markdown";

/** Small things this browser remembers; the app works without them. */
function remember(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage is full or off.
  }
}

function recall(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export const loadMode = (): Mode =>
  recall("cursive.mode") === "markdown" ? "markdown" : "visual";
export const saveMode = (mode: Mode) => remember("cursive.mode", mode);

/** Whether the map shows next to the page. */
export const loadMapOpen = () => recall("cursive.map") === "open";
export const saveMapOpen = (open: boolean) =>
  remember("cursive.map", open ? "open" : "closed");

/** What the map of a project shows, and how it colors its dots. */
export interface MapSettings {
  works: boolean;
  files: boolean;
  lonely: boolean;
  /** "folder", or a database's page and a field key: `Reading list.md#status`. */
  color: string;
  /** "", "unlinked", "cited-once" or `unused:` and a database's page. */
  point: string;
}

export const DEFAULT_MAP: MapSettings = {
  works: true,
  files: false,
  lonely: true,
  color: "folder",
  point: "",
};

/** The map's settings for a project, on this device. */
export function loadMapSettings(project: string): MapSettings {
  try {
    const value: unknown = JSON.parse(recall(`cursive.map.${project}`) ?? "{}");
    if (!value || typeof value !== "object") return DEFAULT_MAP;
    const read = value as Partial<Record<keyof MapSettings, unknown>>;
    const flag = (key: "works" | "files" | "lonely") =>
      typeof read[key] === "boolean" ? read[key] : DEFAULT_MAP[key];
    return {
      works: flag("works"),
      files: flag("files"),
      lonely: flag("lonely"),
      color: typeof read.color === "string" ? read.color : DEFAULT_MAP.color,
      point: typeof read.point === "string" ? read.point : DEFAULT_MAP.point,
    };
  } catch {
    return DEFAULT_MAP;
  }
}
export const saveMapSettings = (project: string, settings: MapSettings) =>
  remember(`cursive.map.${project}`, JSON.stringify(settings));

export const loadOpenPage = () => recall("cursive.page");
export const saveOpenPage = (path: string) => remember("cursive.page", path);

/** The project folder the desktop app had open last. */
export const loadFolder = () => recall("cursive.folder");
export const saveFolder = (path: string) => remember("cursive.folder", path);
export function forgetFolder(): void {
  try {
    localStorage.removeItem("cursive.folder");
  } catch {
    // Storage is off.
  }
}

export function loadClosedFolders(): string[] {
  try {
    const value: unknown = JSON.parse(recall("cursive.closed") ?? "[]");
    return Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
}
export const saveClosedFolders = (paths: string[]) =>
  remember("cursive.closed", JSON.stringify(paths));

/** The sidebar's width, in pixels. */
export const loadSidebarWidth = () => Number(recall("cursive.sidebar-width")) || 248;
export const saveSidebarWidth = (width: number) =>
  remember("cursive.sidebar-width", String(width));

/** Words in a text, for the status bar. */

/** The kind of file the reader exported last. */
export const loadExportFormat = () => recall("cursive.export-format");
export const saveExportFormat = (format: string) =>
  remember("cursive.export-format", format);
export const loadExportPaper = () => recall("cursive.export-paper");
export const saveExportPaper = (paper: string) =>
  remember("cursive.export-paper", paper);
