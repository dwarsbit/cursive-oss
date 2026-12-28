import {
  ChevronRight,
  Database,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  LayoutPanelTop,
  MonitorSmartphone,
  Plus,
  Presentation,
  Trash2,
  Search,
  Waypoints,
  Settings,
} from "lucide-react";
import { createContext, useContext, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DownloadApps } from "@scholarkit/account-menu";
import { HelpButton } from "@scholarkit/editor/components/HelpButton";
import { cn } from "@scholarkit/editor/lib/cn";
import { dragWindow, shortcut } from "@scholarkit/editor/lib/platform";
import { scrollNearEdge, startPointerDrag } from "@scholarkit/editor/lib/pointer-drag";
import { countPages, parentOf, rowsIn, type TreeNode } from "@/lib/project";
import {
  pageLanding,
  rowKey,
  slideLanding,
  slideTarget,
  type DropPlace,
  type Landing,
  type MeasuredRow,
} from "@/lib/tree-drag";
import { entriesFolder } from "@scholarkit/editor/lib/database";
import {
  ContextMenu,
  type MenuAt,
  type MenuEntry,
} from "@scholarkit/editor/components/ContextMenu";
import { messageOf } from "@scholarkit/editor/components/Dialog";
import { Mark } from "./Mark";
import { t } from "@scholarkit/i18n";

/** The row a drag picks up, and how deep in the tree it stands. */
type Dragged =
  | { kind: "page"; node: TreeNode; depth: number }
  | { kind: "slide"; path: string; index: number; title: string; depth: number };

/** What is being dragged in the tree, where it is now and where it would land. */
interface TreeDrag {
  from: Dragged;
  /** Null when it stays where it was. */
  over: Landing | null;
  left: number;
  top: number;
  width: number;
}

/** The tree's shared state: the drag under way, and how rows start one or open their menu. */
const TreeContext = createContext<{
  drag: TreeDrag | null;
  press: (event: React.PointerEvent<HTMLElement>, from: Dragged) => void;
  openMenu: (event: React.MouseEvent, entries: MenuEntry[]) => void;
}>({ drag: null, press: () => {}, openMenu: () => {} });

/** The empty place a dragged row lands on when let go now. */
function Slot({ depth }: { depth: number }) {
  return (
    <div
      aria-hidden
      className="h-7 rounded-md border border-dashed border-tint/50 bg-tint-soft"
      style={{ marginLeft: depth * 16 }}
    />
  );
}

/** The slot at this side of a row, when the drag lands there. */
function SlotAt({ place, row, depth }: Landing & { depth: number }) {
  const over = useContext(TreeContext).drag?.over;
  return over?.row === row && over.place === place ? <Slot depth={depth} /> : null;
}

export interface SidebarProps {
  projectName: string;
  tree: TreeNode[];
  /** The open page's path. */
  active: string | null;
  /** Folders shown closed. */
  closed: ReadonlySet<string>;
  /** A folder or page whose name is being typed. */
  renaming: string | null;
  onOpen: (path: string) => void;
  onToggle: (path: string) => void;
  /** Adds a note in a folder ("" for the top). */
  onNewPage: (folder: string) => void;
  /** The presentations by path: what each of their slides is called. */
  decks?: ReadonlyMap<string, string[]>;
  /** The pages that are posters. */
  posters?: ReadonlySet<string>;
  /** The slide being worked on, in the open presentation. */
  slide?: number;
  onOpenSlide?: (path: string, index: number) => void;
  /** These three change the open presentation. */
  onNewSlide?: () => void;
  onDeleteSlide?: (index: number) => void;
  onMoveSlide?: (from: number, to: number) => void;
  onNewPresentation?: (folder: string) => void;
  onNewPoster?: (folder: string) => void;
  /** Adds a database in a folder ("" for the top). */
  onNewDatabase?: (folder: string) => void;
  onNewFolder: () => void;
  /** Moves a page next to another page, or into a folder. */
  onMovePage?: (path: string, target: string, place: DropPlace) => void;
  /** The sidebar's width, in pixels; dragging its edge changes it. */
  width?: number;
  onResize?: (width: number) => void;
  onRename: (path: string | null) => void;
  /** Takes the name typed for a folder, or the title typed for a page. */
  onRenamed: (node: TreeNode, name: string) => void;
  onDelete: (node: TreeNode) => void;
  /** Gives the project another name; only where the app can. Rejects with why not. */
  onRenameProject?: (name: string) => Promise<void>;
  /** Opens another project; only where the app can. */
  onSwitchProject?: () => void;
  switchLabel?: string;
  /** The app's icon with the list of Scholarkit's apps; the plain icon without it. */
  switcher?: React.ReactNode;
  /** Opens the search across the project's pages. */
  onSearch?: () => void;
  /** Shows the map of the project, or the page again. */
  onMap?: () => void;
  /** The map of the project is showing. */
  mapView?: boolean;
  onSettings: () => void;
}

function RowButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className="row-action grid size-5 flex-none place-items-center rounded text-muted-foreground hover:bg-foreground/10 hover:text-foreground"
    >
      {children}
    </button>
  );
}

function NameField({
  node,
  onDone,
}: {
  node: TreeNode;
  onDone: (name: string | null) => void;
}) {
  const [name, setName] = useState(node.label);
  return (
    <input
      autoFocus
      value={name}
      aria-label={node.kind === "folder" ? t("Folder name") : t("Page title")}
      onFocus={(event) => event.target.select()}
      onChange={(event) => setName(event.target.value)}
      onBlur={() => onDone(name)}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key === "Enter") onDone(name);
        if (event.key === "Escape") onDone(null);
      }}
      className="h-5 min-w-0 flex-1 rounded border border-ring bg-background px-1 text-xs outline-none"
    />
  );
}

/** What a right-click on a folder or page offers. */
function rowMenu(node: TreeNode, props: SidebarProps): MenuEntry[] {
  const folder = node.kind === "folder" ? node.path : parentOf(node.path);
  return [
    ...(node.database
      ? [
          {
            label: t("Add entry"),
            onSelect: () => props.onNewPage(entriesFolder(node.path)),
          },
          "separator" as const,
        ]
      : []),
    { label: t("Add note"), onSelect: () => props.onNewPage(folder) },
    ...(props.onNewPresentation
      ? [
          {
            label: t("Add presentation"),
            onSelect: () => props.onNewPresentation?.(folder),
          },
        ]
      : []),
    ...(props.onNewPoster
      ? [{ label: t("Add poster"), onSelect: () => props.onNewPoster?.(folder) }]
      : []),
    "separator",
    { label: t("Rename"), onSelect: () => props.onRename(node.path) },
    { label: t("Delete"), destructive: true, onSelect: () => props.onDelete(node) },
  ];
}

function Rows({
  nodes,
  depth,
  ...props
}: SidebarProps & { nodes: TreeNode[]; depth: number }) {
  const tree = useContext(TreeContext);
  const { drag } = tree;
  const draggedPath = drag?.from.kind === "page" ? drag.from.node.path : null;
  return (
    <ul
      role={depth === 0 ? "tree" : "group"}
      aria-label={depth === 0 ? t("Contents") : undefined}
    >
      {nodes.map((node) => {
        // A presentation opens and closes like a folder, over its slides; a database over its entries.
        const slides = node.kind === "page" ? props.decks?.get(node.path) : undefined;
        const opens = node.kind === "folder" || slides || node.database;
        // A dragged row comes loose without the rows under it.
        const dragged = node.path === draggedPath;
        const open = opens && !dragged && !props.closed.has(node.path);
        const current = node.path === props.active;
        const pad = { paddingLeft: 4 + depth * 16 };
        const PageIcon = slides
          ? Presentation
          : props.posters?.has(node.path)
            ? LayoutPanelTop
            : node.database
              ? Database
              : FileText;
        const caret = (
          <button
            type="button"
            aria-label={open ? `Close ${node.label}` : `Open ${node.label}`}
            className="caret grid size-5 flex-none place-items-center rounded text-muted-foreground hover:bg-foreground/10"
            onClick={(event) => {
              event.stopPropagation();
              props.onToggle(node.path);
            }}
          >
            <ChevronRight
              className={cn("size-3.5 transition-transform", open && "rotate-90")}
              aria-hidden
            />
          </button>
        );
        const nameField = (
          <NameField
            node={node}
            onDone={(name) => {
              props.onRename(null);
              if (name !== null) props.onRenamed(node, name);
            }}
          />
        );
        if (dragged && drag?.over?.place !== "into")
          return <li key={node.path}>{!drag?.over && <Slot depth={depth} />}</li>;
        return (
          <li
            key={node.path}
            role="treeitem"
            aria-expanded={opens ? Boolean(open) : undefined}
            aria-selected={current}
          >
            <SlotAt row={node.path} place="before" depth={depth} />
            {node.kind === "folder" ? (
              <div
                className={cn(
                  "row group",
                  drag?.over?.row === node.path && "row-drop-into",
                )}
                style={pad}
                data-row="folder"
                data-key={node.path}
                onClick={() => props.onToggle(node.path)}
                onDoubleClick={() => props.onRename(node.path)}
                onContextMenu={(event) => tree.openMenu(event, rowMenu(node, props))}
              >
                {caret}
                <Folder
                  className="size-3.5 flex-none text-muted-foreground"
                  aria-hidden
                />
                {props.renaming === node.path ? (
                  nameField
                ) : (
                  <>
                    <span className="min-w-0 flex-1 truncate">{node.label}</span>
                    <RowButton
                      label={t("Add note in {label}", { label: node.label })}
                      onClick={() => props.onNewPage(node.path)}
                    >
                      <Plus className="size-3.5" aria-hidden />
                    </RowButton>
                    <RowButton
                      label={t("Delete {label}", { label: node.label })}
                      onClick={() => props.onDelete(node)}
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </RowButton>
                    <span className="row-count text-2xs text-muted-foreground tabular-nums">
                      {countPages(node)}
                    </span>
                  </>
                )}
              </div>
            ) : (
              <div
                // An open presentation shows where you are on its slide's row.
                className={cn(
                  "row group",
                  current && (slides && open ? "font-medium" : "row-active"),
                  dragged && "opacity-40",
                )}
                style={pad}
                data-row="page"
                data-key={node.path}
                onPointerDown={(event) =>
                  props.renaming !== node.path &&
                  tree.press(event, { kind: "page", node, depth })
                }
                onDoubleClick={() => props.onRename(node.path)}
                onContextMenu={(event) => tree.openMenu(event, rowMenu(node, props))}
              >
                {slides || node.database ? (
                  caret
                ) : (
                  <span className="size-5 flex-none" />
                )}
                <PageIcon
                  className={cn(
                    "size-3.5 flex-none",
                    current ? "text-tint" : "text-muted-foreground",
                  )}
                  aria-hidden
                />
                {props.renaming === node.path ? (
                  nameField
                ) : (
                  <>
                    <button
                      type="button"
                      aria-current={current ? "page" : undefined}
                      onClick={() => props.onOpen(node.path)}
                      className="row-main min-w-0 flex-1 truncate text-left"
                    >
                      {node.label}
                    </button>
                    {node.database && (
                      <RowButton
                        label={t("Add entry in {label}", { label: node.label })}
                        onClick={() => props.onNewPage(entriesFolder(node.path))}
                      >
                        <Plus className="size-3.5" aria-hidden />
                      </RowButton>
                    )}
                    <RowButton
                      label={t("Delete {label}", { label: node.label })}
                      onClick={() => props.onDelete(node)}
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </RowButton>
                    {slides && (
                      <span className="row-count text-2xs text-muted-foreground tabular-nums">
                        {slides.length}
                      </span>
                    )}
                    {node.database && (
                      <span className="row-count text-2xs text-muted-foreground tabular-nums">
                        {node.children.length}
                      </span>
                    )}
                  </>
                )}
              </div>
            )}
            {open && node.children.length > 0 && (
              <Rows {...props} nodes={node.children} depth={depth + 1} />
            )}
            {open && slides && (
              <Slides
                path={node.path}
                titles={slides}
                depth={depth + 1}
                props={props}
              />
            )}
            <SlotAt row={node.path} place="after" depth={depth} />
          </li>
        );
      })}
    </ul>
  );
}

/** A presentation's slides, as rows under it. The open presentation's can be dragged and deleted. */
function Slides({
  path,
  titles,
  depth,
  props,
}: {
  path: string;
  titles: string[];
  depth: number;
  props: SidebarProps;
}) {
  const { drag } = useContext(TreeContext);
  const from =
    drag?.from.kind === "slide" && drag.from.path === path ? drag.from : null;
  return (
    <ul role="group">
      {titles.map((title, index) =>
        from?.index === index ? (
          <li key={index}>{!drag?.over && <Slot depth={depth} />}</li>
        ) : (
          <li
            key={index}
            role="treeitem"
            aria-selected={path === props.active && index === props.slide}
          >
            <SlotAt row={rowKey(path, index)} place="before" depth={depth} />
            <SlideRow
              path={path}
              title={title}
              index={index}
              depth={depth}
              movable={titles.length > 1}
              props={props}
            />
            <SlotAt row={rowKey(path, index)} place="after" depth={depth} />
          </li>
        ),
      )}
      {path === props.active && props.onNewSlide && (
        <li>
          <div className="row" style={{ paddingLeft: 4 + depth * 16 }}>
            <span className="grid w-5 flex-none place-items-center text-muted-foreground">
              <Plus className="size-3" aria-hidden />
            </span>
            <button
              type="button"
              onClick={props.onNewSlide}
              className="row-main min-w-0 flex-1 truncate text-left text-muted-foreground"
            >
              {t("Add slide")}
            </button>
          </div>
        </li>
      )}
    </ul>
  );
}

function SlideRow({
  path,
  title,
  index,
  depth,
  movable,
  props,
}: {
  path: string;
  title: string;
  index: number;
  depth: number;
  movable?: boolean;
  props: SidebarProps;
}) {
  const tree = useContext(TreeContext);
  const open = path === props.active;
  const current = open && index === props.slide;
  return (
    <div
      data-row="slide"
      data-key={rowKey(path, index)}
      className={cn("row group", current && "row-active")}
      style={{ paddingLeft: 4 + depth * 16 }}
      onPointerDown={(event) =>
        open &&
        movable &&
        tree.press(event, { kind: "slide", path, index, title, depth })
      }
      onContextMenu={(event) =>
        tree.openMenu(
          event,
          open
            ? [
                ...(props.onNewSlide
                  ? [{ label: t("Add slide"), onSelect: props.onNewSlide }]
                  : []),
                "separator" as const,
                {
                  label: t("Delete"),
                  destructive: true,
                  onSelect: () => props.onDeleteSlide?.(index),
                },
              ]
            : [],
        )
      }
    >
      <span className="w-5 flex-none text-center text-2xs text-muted-foreground tabular-nums">
        {index + 1}
      </span>
      <button
        type="button"
        aria-current={current ? "true" : undefined}
        aria-label={t("Slide {number}: {title}", {
          number: index + 1,
          title: title || t("Empty slide"),
        })}
        onClick={() => props.onOpenSlide?.(path, index)}
        className={cn(
          "row-main min-w-0 flex-1 truncate text-left",
          !title && "text-muted-foreground",
        )}
      >
        {title || t("Empty slide")}
      </button>
      {open && (
        <RowButton
          label={t("Delete slide {number}", { number: index + 1 })}
          onClick={() => props.onDeleteSlide?.(index)}
        >
          <Trash2 className="size-3.5" aria-hidden />
        </RowButton>
      )}
    </div>
  );
}

/** The dragged row, loose from the tree: it follows the pointer. */
function Lifted({ drag, props }: { drag: TreeDrag; props: SidebarProps }) {
  const { from } = drag;
  return createPortal(
    <div
      inert
      className="popover pointer-events-none fixed z-50 text-xs"
      style={{ left: drag.left, top: drag.top, width: drag.width }}
    >
      {from.kind === "page" ? (
        <Rows
          {...props}
          nodes={[from.node]}
          depth={from.depth}
          closed={new Set([from.node.path])}
        />
      ) : (
        <SlideRow {...from} props={props} />
      )}
    </div>,
    document.body,
  );
}

/** The project's name. Where the app can rename the project, a click turns it into a field. */
function ProjectName({
  name,
  onRename,
}: {
  name: string;
  onRename?: (name: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const busy = useRef(false);

  if (!onRename) return <span className="min-w-0 flex-1 truncate px-1">{name}</span>;
  // The name, and the field that renames it, take the room up to the buttons.

  const close = () => {
    setDraft(null);
    setProblem(null);
  };
  const commit = async () => {
    const wanted = draft?.trim();
    if (busy.current) return;
    if (!wanted || wanted === name) return close();
    busy.current = true;
    try {
      await onRename(wanted);
      close();
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      busy.current = false;
    }
  };

  if (draft === null) {
    return (
      <span className="flex min-w-0 flex-1">
        <button
          type="button"
          title={t("Rename project")}
          onClick={() => setDraft(name)}
          className="h-7 min-w-0 truncate rounded-md px-1 text-left hover:bg-accent"
        >
          {name}
        </button>
      </span>
    );
  }
  return (
    <span className="relative min-w-0 flex-1">
      <input
        autoFocus
        value={draft}
        aria-label={t("Project name")}
        aria-invalid={problem !== null}
        maxLength={120}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          setDraft(event.target.value);
          setProblem(null);
        }}
        // Leaving the field renames; with a problem on show, it gives up.
        onBlur={() => (problem ? close() : void commit())}
        onKeyDown={(event) => {
          if (event.key === "Enter") void commit();
          if (event.key === "Escape") close();
        }}
        className="h-7 w-full rounded-md border border-ring bg-background px-1 text-sm font-semibold outline-none"
      />
      {problem && (
        <span
          role="alert"
          className="popover absolute top-full left-0 z-20 mt-1 w-56 px-2 py-1.5 text-xs font-normal text-destructive"
        >
          {problem}
        </span>
      )}
    </span>
  );
}

/** The rows of the tree, measured from the list's top; those under the dragged row close up. */
function measure(list: HTMLElement, pressed: HTMLElement): MeasuredRow[] {
  const own = pressed.closest("li");
  const origin = list.getBoundingClientRect().top - list.scrollTop;
  const under = own ? own.offsetHeight - pressed.offsetHeight : 0;
  const rows: MeasuredRow[] = [];
  let after = false;
  for (const row of list.querySelectorAll<HTMLElement>("[data-row]")) {
    if (row !== pressed && own?.contains(row)) continue;
    const { top, height } = row.getBoundingClientRect();
    rows.push({
      kind: row.dataset.row as MeasuredRow["kind"],
      key: row.dataset.key ?? "",
      top: top - origin - (after ? under : 0),
      height,
    });
    if (row === pressed) after = true;
  }
  return rows;
}

/** The sidebar's edge, which a drag makes wider or narrower. */
function Resizer({
  width,
  onResize,
}: {
  width: number;
  onResize: (width: number) => void;
}) {
  return (
    <div
      className="sidebar-resizer"
      role="separator"
      aria-orientation="vertical"
      aria-label={t("Sidebar width")}
      aria-valuenow={width}
      title={t("Drag to resize")}
      onDoubleClick={() => onResize(SIDEBAR_WIDTH)}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        const start = event.clientX;
        startPointerDrag(event, {
          threshold: 0,
          cursor: "col-resize",
          onMove: (move) => onResize(clampWidth(width + move.clientX - start)),
          onDrop: () => {},
        });
      }}
    />
  );
}

export const SIDEBAR_WIDTH = 248;
export const clampWidth = (width: number) =>
  Math.round(Math.min(480, Math.max(180, width)));

/** The project's notes, presentations and folders as a tree, with the buttons to add to it. */
export function Sidebar(props: SidebarProps) {
  const [drag, setDrag] = useState<TreeDrag | null>(null);
  const [menu, setMenu] = useState<MenuAt | null>(null);
  const list = useRef<HTMLDivElement>(null);

  const press = (event: React.PointerEvent<HTMLElement>, from: Dragged) => {
    if (event.button !== 0 || event.pointerType === "touch") return;
    if ((event.target as HTMLElement).closest("input, .row-action, .caret")) return;
    const container = list.current;
    if (!container) return;
    const pressed = event.currentTarget;
    const row = pressed.getBoundingClientRect();
    const [x, y] = [event.clientX - row.left, event.clientY - row.top];
    let rows: MeasuredRow[] = [];

    const landing = (move: PointerEvent): Landing | null => {
      const box = container.getBoundingClientRect();
      // Outside the list, letting go changes nothing.
      if (
        move.clientX < box.left ||
        move.clientX > box.right ||
        move.clientY < box.top ||
        move.clientY > box.bottom
      )
        return null;
      const at = move.clientY - box.top + container.scrollTop;
      if (from.kind === "slide") return slideLanding(rows, from.path, from.index, at);
      const { path } = from.node;
      const siblings = rowsIn(props.tree, parentOf(path)).map((node) => node.path);
      const last = props.tree.findLast((node) => node.kind === "page")?.path;
      return pageLanding(rows, path, at, siblings, last);
    };
    startPointerDrag(event, {
      onStart: () => (rows = measure(container, pressed)),
      onMove: (move) => {
        scrollNearEdge(container, move.clientY);
        setDrag({
          from,
          over: landing(move),
          left: move.clientX - x,
          top: move.clientY - y,
          width: row.width,
        });
      },
      onDrop: (drop) => {
        const over = landing(drop);
        if (!over) return;
        if (from.kind === "page")
          props.onMovePage?.(from.node.path, over.row, over.place);
        else props.onMoveSlide?.(from.index, slideTarget(over, from.index));
      },
      onEnd: () => setDrag(null),
    });
  };

  const openMenu = (event: React.MouseEvent, entries: MenuEntry[]) => {
    event.preventDefault();
    event.stopPropagation();
    if (entries.length) setMenu({ x: event.clientX, y: event.clientY, entries });
  };

  const add = (folder: string): MenuEntry[] => [
    { label: t("Add note"), onSelect: () => props.onNewPage(folder) },
    ...(props.onNewPresentation
      ? [
          {
            label: t("Add presentation"),
            onSelect: () => props.onNewPresentation?.(folder),
          },
        ]
      : []),
    ...(props.onNewPoster
      ? [{ label: t("Add poster"), onSelect: () => props.onNewPoster?.(folder) }]
      : []),
    ...(props.onNewDatabase
      ? [{ label: t("Add database"), onSelect: () => props.onNewDatabase?.(folder) }]
      : []),
    { label: t("Add folder"), onSelect: props.onNewFolder },
  ];

  return (
    <aside className="sidebar" aria-label={t("Project")}>
      <div
        className="sidebar-head flex h-11 flex-none items-center gap-1 px-2 text-sm font-semibold"
        onPointerDown={dragWindow}
      >
        {props.switcher ?? (
          <span className="mr-1 flex-none">
            <Mark className="size-[22px]" />
          </span>
        )}
        <ProjectName name={props.projectName} onRename={props.onRenameProject} />
        {props.onSwitchProject && (
          <button
            type="button"
            aria-label={props.switchLabel}
            title={props.switchLabel}
            onClick={props.onSwitchProject}
            className="grid size-6 flex-none place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <FolderOpen className="size-3.5" aria-hidden />
          </button>
        )}
      </div>

      <div className="flex h-6 items-center justify-end gap-0.5 px-2 pt-1 pb-1 text-xs font-medium text-muted-foreground">
        {props.onSearch && (
          <button
            type="button"
            title={`${t("Search the project")} (${shortcut("Mod+Shift+F")})`}
            onClick={props.onSearch}
            className="mr-auto inline-flex h-6 items-center gap-1.5 rounded-md px-1.5 hover:bg-accent hover:text-foreground"
          >
            <Search className="size-3.5" aria-hidden />
            {t("Search")}
          </button>
        )}
        {props.onMap && (
          <button
            type="button"
            aria-label={t("Map of the project")}
            title={t("Map of the project")}
            aria-pressed={props.mapView}
            onClick={props.onMap}
            className={cn(
              "grid size-6 place-items-center rounded-md hover:bg-accent hover:text-foreground",
              props.mapView && "bg-tint-soft text-tint-foreground hover:bg-tint-soft",
            )}
          >
            <Waypoints className="size-3.5" aria-hidden />
          </button>
        )}
        <button
          type="button"
          aria-label={t("Add folder")}
          title={t("Add folder")}
          onClick={props.onNewFolder}
          className="grid size-6 place-items-center rounded-md hover:bg-accent hover:text-foreground"
        >
          <FolderPlus className="size-3.5" aria-hidden />
        </button>
        {props.onNewDatabase && (
          <button
            type="button"
            aria-label={t("Add database")}
            title={t("Add database")}
            onClick={() => props.onNewDatabase?.("")}
            className="grid size-6 place-items-center rounded-md hover:bg-accent hover:text-foreground"
          >
            <Database className="size-3.5" aria-hidden />
          </button>
        )}
        {props.onNewPresentation && (
          <button
            type="button"
            aria-label={t("Add presentation")}
            title={t("Add presentation")}
            onClick={() => props.onNewPresentation?.("")}
            className="grid size-6 place-items-center rounded-md hover:bg-accent hover:text-foreground"
          >
            <Presentation className="size-3.5" aria-hidden />
          </button>
        )}
        {props.onNewPoster && (
          <button
            type="button"
            aria-label={t("Add poster")}
            title={t("Add poster")}
            onClick={() => props.onNewPoster?.("")}
            className="grid size-6 place-items-center rounded-md hover:bg-accent hover:text-foreground"
          >
            <LayoutPanelTop className="size-3.5" aria-hidden />
          </button>
        )}
        <button
          type="button"
          aria-label={t("Add note")}
          title={t("Add note")}
          onClick={() => props.onNewPage("")}
          className="grid size-6 place-items-center rounded-md hover:bg-accent hover:text-foreground"
        >
          <Plus className="size-3.5" aria-hidden />
        </button>
      </div>

      <div
        ref={list}
        className="min-h-0 flex-1 overflow-y-auto pb-2"
        onContextMenu={(event) => openMenu(event, add(""))}
      >
        <TreeContext.Provider value={{ drag, press, openMenu }}>
          {props.tree.length === 0 ? (
            <p className="px-2 py-1 text-xs text-muted-foreground">
              {t("Nothing here yet")}
            </p>
          ) : (
            <Rows {...props} nodes={props.tree} depth={0} />
          )}
        </TreeContext.Provider>
      </div>
      <div className="flex-none border-t pt-1">
        <DownloadApps app="cursive">
          {(open, label) => (
            <button
              type="button"
              onClick={open}
              className="row w-full gap-2 px-2 text-left"
            >
              <MonitorSmartphone
                className="size-3.5 flex-none text-muted-foreground"
                aria-hidden
              />
              <span className="min-w-0 flex-1 truncate">{label}</span>
            </button>
          )}
        </DownloadApps>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={props.onSettings}
            className="row min-w-0 flex-1 gap-2 px-2 text-left"
          >
            <Settings
              className="size-3.5 flex-none text-muted-foreground"
              aria-hidden
            />
            <span className="min-w-0 flex-1 truncate">{t("Settings")}</span>
          </button>
          <HelpButton
            start="https://scholarkit.app/docs/cursive/getting-started/"
            guide={{
              label: t("Cursive documentation"),
              url: "https://scholarkit.app/docs/cursive/",
            }}
            source="https://github.com/dwarsbit/cursive-oss"
            shortcuts={[
              ["Mod+F", t("Find in the page")],
              ["Mod+Shift+F", t("Search the project")],
              ["Mod+/", t("Switch between blocks and Markdown")],
              ["Mod+P", t("Export")],
              ["Mod+J", t("Ask the assistant")],
            ]}
          />
        </div>
      </div>
      {props.onResize && (
        <Resizer width={props.width ?? SIDEBAR_WIDTH} onResize={props.onResize} />
      )}
      {menu && <ContextMenu menu={menu} onClose={() => setMenu(null)} />}
      {drag && <Lifted drag={drag} props={props} />}
    </aside>
  );
}
