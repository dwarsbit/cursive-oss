import { EmptyState } from "@scholarkit/editor/components/EmptyState";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Database,
  FileText,
  Folder,
  Library,
  Maximize,
  Minus,
  Paperclip,
  Plus,
  Quote,
  Search,
  Waypoints,
} from "lucide-react";
import { t, tn } from "@scholarkit/i18n";
import { cn } from "@scholarkit/editor/lib/cn";
import { Select } from "@scholarkit/editor/components/Select";
import { useBinderSource } from "@scholarkit/editor/references/binders";
import { fieldName, isDatabase } from "@scholarkit/editor/lib/database";
import {
  colorFields,
  colorValue,
  degrees,
  pointOut,
  showGraph,
  tiesOf,
  type ColorField,
  type Dot,
  type Graph,
  type Question,
  type Tie,
} from "@scholarkit/editor/lib/graph";
import { placeLabels, type Placed } from "@scholarkit/editor/lib/graph-layout";
import { pageLabel } from "@scholarkit/editor/lib/paths";
import { useMapLayout } from "@/lib/map-layout";
import { loadMapSettings, saveMapSettings, type MapSettings } from "@/lib/prefs";

/**
 * The colors folders take, in order; the top of the project is gray and
 * works cited without a note are amber rings.
 */
const FOLDER_COLORS = ["rust", "violet", "sky", "green", "pink", "teal"];
/** The most dots a map draws: the most linked ones. */
const MOST = 5000;
/** The most names a map writes at once, biggest dots first. */
const NAMES = 300;

interface View {
  x: number;
  y: number;
  k: number;
}

interface LegendRow {
  key: string;
  label: string;
  color: string;
  count: number;
  ring?: boolean;
}

interface Coloring {
  /** A dot's color: an option color, or "none" for a dot the field doesn't apply to. */
  of: (dot: Dot) => string;
  legend: LegendRow[];
}

const topFolder = (dot: Dot) => dot.folder.split("/")[0];

/**
 * Colors by top folder. The colors go by every folder with pages in the
 * project, so a folder keeps its color whatever the map shows.
 */
function byFolder(dots: Dot[], all: Dot[]): Coloring {
  const counts = new Map<string, number>();
  let works = 0;
  let files = 0;
  for (const dot of dots) {
    if (dot.kind === "work") works++;
    else if (dot.kind === "file") files++;
    else counts.set(topFolder(dot), (counts.get(topFolder(dot)) ?? 0) + 1);
  }
  const folders = [...new Set(all.filter((dot) => dot.kind === "page").map(topFolder))]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const color = new Map<string, string>(
    folders.map((folder, i) => [folder, FOLDER_COLORS[i % FOLDER_COLORS.length]]),
  );
  const legend: LegendRow[] = folders
    .filter((folder) => counts.has(folder))
    .map((folder) => ({
      key: folder,
      label: folder,
      color: color.get(folder)!,
      count: counts.get(folder)!,
    }));
  if (counts.has(""))
    legend.push({
      key: "",
      label: t("Top of the project"),
      color: "gray",
      count: counts.get("")!,
    });
  if (works)
    legend.push({
      key: "work",
      label: t("Cited, no note yet"),
      color: "amber",
      count: works,
      ring: true,
    });
  if (files)
    legend.push({
      key: "\nfiles",
      label: t("Attachments"),
      color: "empty",
      count: files,
    });
  return {
    of: (dot) =>
      dot.kind === "work"
        ? "amber"
        : dot.kind === "file"
          ? "empty"
          : (color.get(topFolder(dot)) ?? "gray"),
    legend,
  };
}

function byField(dots: Dot[], color: ColorField): Coloring {
  const { field } = color;
  const options =
    field.kind === "checkbox"
      ? [
          { name: "yes", label: t("Checked"), color: "green" },
          { name: "no", label: t("Not checked"), color: "gray" },
        ]
      : (field.options ?? []).map((option) => ({
          name: option.name,
          label: option.name,
          color: option.color,
        }));
  const colorOf = new Map(options.map((option) => [option.name, option.color]));
  const of = (dot: Dot) => {
    if (dot.database !== color.database) return "none";
    const value = colorValue(dot, color);
    return value === null ? "empty" : (colorOf.get(value) ?? "gray");
  };
  const counts = new Map<string, number>();
  let empty = 0;
  let outside = 0;
  for (const dot of dots) {
    if (dot.database !== color.database) outside++;
    else {
      const value = colorValue(dot, color);
      if (value === null) empty++;
      else counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  const legend: LegendRow[] = options.map((option) => ({
    key: option.name,
    label: option.label,
    color: option.color,
    count: counts.get(option.name) ?? 0,
  }));
  if (empty)
    legend.push({ key: "\nempty", label: t("Empty"), color: "empty", count: empty });
  if (outside)
    legend.push({
      key: "\nnone",
      label: t("Not in {database}", { database: color.name }),
      color: "none",
      count: outside,
    });
  return { of, legend };
}

const colorKey = (color: ColorField) => `${color.database}#${color.field.key}`;

function question(point: string): Question | null {
  if (point === "unlinked" || point === "cited-once") return { kind: point };
  if (point.startsWith("unused:")) return { kind: "unused", database: point.slice(7) };
  return null;
}

/** The most linked dots of a big map, and the lines between them. */
function mostLinked(graph: Graph): Graph {
  if (graph.dots.length <= MOST) return graph;
  const count = degrees(graph);
  const dots = [...graph.dots]
    .sort((a, b) => (count.get(b.id) ?? 0) - (count.get(a.id) ?? 0))
    .slice(0, MOST);
  const ids = new Set(dots.map((dot) => dot.id));
  return {
    dots,
    lines: graph.lines.filter((line) => ids.has(line.from) && ids.has(line.to)),
  };
}

function fit(placed: Map<string, Placed>, width: number, height: number): View {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { x, y, r } of placed.values()) {
    x0 = Math.min(x0, x - r);
    y0 = Math.min(y0, y - r);
    x1 = Math.max(x1, x + r);
    y1 = Math.max(y1, y + r);
  }
  if (!Number.isFinite(x0)) return { x: 0, y: 0, k: 1 };
  const pad = 56;
  const k = Math.min(
    1.4,
    Math.max(
      0.08,
      Math.min((width - pad * 2) / (x1 - x0), (height - pad * 2) / (y1 - y0)),
    ),
  );
  return { k, x: width / 2 - ((x0 + x1) / 2) * k, y: height / 2 - ((y0 + y1) / 2) * k };
}

/** A dot's radius as drawn: a work's ring a little smaller, a file's dot too. */
const radius = (dot: Dot, spot: Placed) =>
  dot.kind === "work" ? spot.r - 1.2 : dot.kind === "file" ? spot.r * 0.8 : spot.r;

function tieText(tie: Tie): string {
  if (tie.kind === "cites") return tie.in ? t("cites it") : t("cited");
  if (tie.kind === "file" && !tie.in) return t("attached");
  return tie.in ? t("links here") : t("linked");
}

/** A work as a line of text: who, when, what and where. */
function workLine(dot: Dot): string {
  const ref = dot.reference;
  if (!ref) return "";
  return [ref.title, ref.container, ref.year].filter((part) => part.trim()).join(" · ");
}

/**
 * The map of a whole project: every page as a dot, with the works it
 * cites and, on request, the files it links to. Dots take the color of
 * their folder or of a database field; Point out lights up the answers
 * to a ready question, such as reading notes no page uses yet.
 */
export function ProjectMap({
  project,
  graph,
  pages,
  onOpen,
  onOpenFile,
}: {
  project: string;
  /** The project's map, with its works and files. */
  graph: Graph;
  pages: Record<string, string>;
  onOpen: (path: string) => void;
  onOpenFile?: (path: string) => void;
}) {
  const [settings, setSettings] = useState<MapSettings>(() => loadMapSettings(project));
  const change = (next: Partial<MapSettings>) =>
    setSettings((current) => {
      const merged = { ...current, ...next };
      saveMapSettings(project, merged);
      return merged;
    });
  const binders = useBinderSource();

  const { works, files, lonely } = settings;
  const shown = useMemo(
    () => showGraph(graph, { works, files, lonely }),
    [graph, works, files, lonely],
  );
  const drawn = useMemo(() => mostLinked(shown), [shown]);
  const byId = useMemo(() => new Map(drawn.dots.map((dot) => [dot.id, dot])), [drawn]);
  const { placed, busy } = useMapLayout(drawn);

  // ---------- Show ----------
  const counts = useMemo(() => {
    const all = showGraph(graph, { works, files, lonely: true });
    const count = degrees(all);
    return {
      works: graph.dots.filter((dot) => dot.kind === "work").length,
      files: graph.dots.filter((dot) => dot.kind === "file").length,
      lonely: all.dots.filter((dot) => dot.kind === "page" && !count.get(dot.id))
        .length,
    };
  }, [graph, works, files]);

  // ---------- Color by ----------
  const fields = useMemo(() => colorFields(pages), [pages]);
  const colorField = fields.find((color) => colorKey(color) === settings.color) ?? null;
  const coloring = useMemo(
    () =>
      colorField ? byField(drawn.dots, colorField) : byFolder(drawn.dots, graph.dots),
    [drawn, colorField, graph],
  );

  // ---------- Point out ----------
  const databases = useMemo(
    () =>
      Object.entries(pages)
        .filter(([, source]) => isDatabase(source))
        .map(([path, source]) => ({ path, name: pageLabel(path, source) }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [pages],
  );
  const asked = question(settings.point);
  const pointed = useMemo(
    () => (asked ? pointOut(drawn, asked) : null),
    // The question is the setting's text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [drawn, settings.point],
  );
  const pointedIds = useMemo(
    () => (pointed ? new Set(pointed.map((dot) => dot.id)) : null),
    [pointed],
  );

  // ---------- The view ----------
  const wrap = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ width: 800, height: 600 });
  const [view, setView] = useState<View | null>(null);
  useEffect(() => {
    const element = wrap.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setSize({
        width: Math.max(200, Math.round(entry.contentRect.width)),
        height: Math.max(200, Math.round(entry.contentRect.height)),
      }),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  // The first layout fits the box, and so does one after Show changed;
  // one after a page changed keeps where you looked.
  const refit = useRef(true);
  useEffect(() => {
    refit.current = true;
  }, [works, files, lonely]);
  useEffect(() => {
    if (!placed || !refit.current) return;
    refit.current = false;
    setView(fit(placed, size.width, size.height));
    // Only a new layout fits again, not a resize.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placed]);
  const at = view ?? { x: 0, y: 0, k: 1 };

  const zoom = (factor: number, cx = size.width / 2, cy = size.height / 2) =>
    setView((current) => {
      const v = current ?? at;
      const k = Math.min(4, Math.max(0.05, v.k * factor));
      return { k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k };
    });
  // The wheel zooms the map instead of scrolling the window.
  const zoomRef = useRef(zoom);
  useEffect(() => {
    zoomRef.current = zoom;
  });
  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const box = element.getBoundingClientRect();
      zoomRef.current(
        Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0015)),
        event.clientX - box.left,
        event.clientY - box.top,
      );
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [placed]);

  // ---------- Hover and the card ----------
  const [hover, setHover] = useState<string | null>(null);
  const [card, setCard] = useState<string | null>(null);
  const near = useMemo(() => {
    const out = new Map<string, Set<string>>();
    const tie = (a: string, b: string) => {
      if (!out.has(a)) out.set(a, new Set());
      out.get(a)!.add(b);
    };
    for (const line of drawn.lines) {
      tie(line.from, line.to);
      tie(line.to, line.from);
    }
    return out;
  }, [drawn]);
  const lit = useMemo(
    () => (hover ? new Set([hover, ...(near.get(hover) ?? [])]) : null),
    [hover, near],
  );
  // A card whose dot is gone, such as a page just deleted, closes.
  const cardDot = card ? byId.get(card) : undefined;

  const show = (id: string) => {
    const dot = placed?.get(id);
    if (!dot) return;
    const k = Math.max(at.k, 1);
    setView({ k, x: size.width / 2 - dot.x * k, y: size.height / 2 - dot.y * k });
    setCard(id);
  };
  const openDot = (dot: Dot) => {
    if (dot.kind === "page") onOpen(dot.id);
    else if (dot.kind === "file") onOpenFile?.(dot.id);
    else setCard(dot.id);
  };

  // ---------- Dragging the map ----------
  const drag = useRef<{
    x: number;
    y: number;
    from: View;
    moved: boolean;
    id: string | null;
  } | null>(null);
  const [dragging, setDragging] = useState(false);
  const idOf = (target: EventTarget | null) =>
    (target as Element | null)?.closest?.("[data-id]")?.getAttribute("data-id") ?? null;

  // ---------- Drawing ----------
  const base = useMemo(() => {
    if (!placed) return null;
    return (
      <>
        {drawn.lines.map((line) => {
          const a = placed.get(line.from);
          const b = placed.get(line.to);
          if (!a || !b) return null;
          return (
            <line
              key={`${line.from}\n${line.to}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              className="map-line"
            />
          );
        })}
        {drawn.dots.map((dot) => {
          const spot = placed.get(dot.id);
          if (!spot) return null;
          return (
            <circle
              key={dot.id}
              data-id={dot.id}
              cx={spot.x}
              cy={spot.y}
              r={radius(dot, spot)}
              className={cn("map-node", `map-c-${coloring.of(dot)}`, dot.kind)}
            />
          );
        })}
      </>
    );
  }, [placed, drawn, coloring]);

  const above = useMemo(() => {
    if (!placed) return null;
    const keep = lit ?? pointedIds;
    if (!keep) return null;
    return (
      <>
        {lit &&
          drawn.lines
            .filter((line) => line.from === hover || line.to === hover)
            .map((line) => {
              const a = placed.get(line.from);
              const b = placed.get(line.to);
              if (!a || !b) return null;
              return (
                <line
                  key={`${line.from}\n${line.to}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  className="map-line hot"
                />
              );
            })}
        {[...keep].map((id) => {
          const dot = byId.get(id);
          const spot = placed.get(id);
          if (!dot || !spot) return null;
          return (
            <circle
              key={id}
              data-id={id}
              cx={spot.x}
              cy={spot.y}
              r={lit ? radius(dot, spot) : Math.max(6, radius(dot, spot))}
              className={cn(
                "map-node",
                `map-c-${coloring.of(dot)}`,
                dot.kind,
                !lit && "pointed",
              )}
            />
          );
        })}
      </>
    );
  }, [placed, lit, pointedIds, drawn, hover, byId, coloring]);

  const strong = useMemo(() => {
    const set = new Set<string>();
    if (hover) set.add(hover);
    if (card) set.add(card);
    if (lit) for (const id of lit) set.add(id);
    else if (pointedIds) for (const id of pointedIds) set.add(id);
    return set;
  }, [hover, card, lit, pointedIds]);

  const labels = useMemo(() => {
    if (!placed) return [];
    const screen = new Map<string, Placed>();
    for (const dot of drawn.dots) {
      const spot = placed.get(dot.id);
      if (!spot) continue;
      const x = spot.x * at.k + at.x;
      const y = spot.y * at.k + at.y;
      if (x < -40 || y < -40 || x > size.width + 40 || y > size.height + 40) continue;
      screen.set(dot.id, { x, y, r: Math.max(1.5, spot.r * at.k) });
    }
    const wanted = [...screen.entries()]
      .filter(([id, spot]) => strong.has(id) || spot.r >= 3)
      .sort(
        ([a, sa], [b, sb]) =>
          Number(strong.has(b)) - Number(strong.has(a)) || sb.r - sa.r,
      )
      .slice(0, NAMES)
      .map(([id]) => {
        const dot = byId.get(id)!;
        return { id, text: dot.label, size: strong.has(id) ? 12.5 : 11.5 };
      });
    // The hovered dot, the card's and a short list pointed out always get their names.
    const keep = new Set([hover ?? "", card ?? ""]);
    if (!lit && pointedIds && pointedIds.size <= 30)
      for (const id of pointedIds) keep.add(id);
    const placedLabels = placeLabels(wanted, screen, size, keep);
    return wanted.flatMap(({ id, text }) => {
      const spot = placedLabels.get(id);
      return spot ? [{ id, text, ...spot }] : [];
    });
  }, [
    placed,
    drawn,
    at.k,
    at.x,
    at.y,
    size,
    strong,
    byId,
    hover,
    card,
    lit,
    pointedIds,
  ]);

  const faded = Boolean(lit ?? pointedIds);

  // ---------- The panel ----------
  const [find, setFind] = useState("");
  const found = useMemo(() => {
    const q = find.trim().toLowerCase();
    if (!q) return [];
    return drawn.dots.filter((dot) => dot.label.toLowerCase().includes(q)).slice(0, 8);
  }, [find, drawn]);

  const colorOptions = [
    { value: "folder", label: t("Folder") },
    ...fields.map((color) => ({
      value: colorKey(color),
      label: t("{field}, from {database}", {
        field: fieldName(color.field),
        database: color.name,
      }),
    })),
  ];
  const pointOptions = [
    { value: "", label: t("Nothing") },
    { value: "unlinked", label: t("Pages nothing links to") },
    { value: "cited-once", label: t("Works cited on one page") },
    ...databases.map((database) => ({
      value: `unused:${database.path}`,
      label: t("{database} entries no other page uses", { database: database.name }),
    })),
  ];

  const ties = cardDot ? tiesOf(shown, cardDot.id) : [];
  const kindLine = (dot: Dot) => {
    if (dot.kind === "work") return { icon: Quote, text: t("Cited, no note yet") };
    if (dot.kind === "file") return { icon: Paperclip, text: t("Attachment") };
    if (dot.database) {
      const name = databases.find((d) => d.path === dot.database)?.name ?? "";
      return {
        icon: Database,
        text: dot.reference ? t("{database} · cited work", { database: name }) : name,
      };
    }
    return { icon: Folder, text: dot.folder || t("Top of the project") };
  };

  return (
    <div className="project-map">
      <div
        ref={wrap}
        className="project-map-canvas"
        onKeyDown={(event) => {
          if (event.key === "Escape") setCard(null);
        }}
      >
        {drawn.dots.length === 0 ? (
          <div className="flex h-full">
            <EmptyState
              icon={<Waypoints aria-hidden />}
              title={t("No links yet")}
              help={t("Type [[ to link a page, or @ to cite a work.")}
            />
          </div>
        ) : (
          <svg
            ref={svg}
            width={size.width}
            height={size.height}
            role="img"
            aria-label={t("Map of the project")}
            className={cn(dragging && "dragging")}
            onPointerOver={(event) => {
              const id = idOf(event.target);
              setHover(id);
              // The card stays on the last dot hovered, so its buttons can be reached.
              if (id && !drag.current?.moved) setCard(id);
            }}
            onPointerLeave={() => setHover(null)}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              drag.current = {
                x: event.clientX,
                y: event.clientY,
                from: at,
                moved: false,
                id: idOf(event.target),
              };
            }}
            onPointerMove={(event) => {
              const d = drag.current;
              if (!d) return;
              const dx = event.clientX - d.x;
              const dy = event.clientY - d.y;
              if (!d.moved && Math.hypot(dx, dy) < 4) return;
              if (!d.moved) {
                d.moved = true;
                setDragging(true);
                event.currentTarget.setPointerCapture(event.pointerId);
              }
              setView({ ...d.from, x: d.from.x + dx, y: d.from.y + dy });
            }}
            onPointerUp={() => {
              const d = drag.current;
              drag.current = null;
              setDragging(false);
              if (!d || d.moved) return;
              const dot = d.id ? byId.get(d.id) : undefined;
              if (dot) openDot(dot);
              else setCard(null);
            }}
          >
            <g transform={`translate(${at.x} ${at.y}) scale(${at.k})`}>
              <g className={cn("map-base", faded && "faded")}>{base}</g>
              {above}
            </g>
            <g className="map-names" aria-hidden>
              {labels.map((label) => (
                <text
                  key={label.id}
                  x={label.x}
                  y={label.y}
                  textAnchor={label.anchor}
                  className={cn(
                    strong.has(label.id) && "strong",
                    faded && !strong.has(label.id) && "faded",
                  )}
                >
                  {label.text}
                </text>
              ))}
            </g>
          </svg>
        )}

        <div className="project-map-badge" aria-live="polite">
          {busy && !placed
            ? t("Drawing the map")
            : pointed
              ? t("{count} of {total} pointed out", {
                  count: pointed.length,
                  total: drawn.dots.length,
                })
              : `${tn(drawn.dots.length, "{count} dot", "{count} dots")} · ${tn(
                  drawn.lines.length,
                  "{count} line",
                  "{count} lines",
                )}`}
          {shown.dots.length > drawn.dots.length &&
            ` · ${t("the {count} most linked of {total}", {
              count: drawn.dots.length,
              total: shown.dots.length,
            })}`}
        </div>

        <div className="project-map-zoom">
          <button
            type="button"
            aria-label={t("Zoom in")}
            title={t("Zoom in")}
            onClick={() => zoom(1.3)}
          >
            <Plus className="size-3.5" aria-hidden />
          </button>
          <button
            type="button"
            aria-label={t("Zoom out")}
            title={t("Zoom out")}
            onClick={() => zoom(1 / 1.3)}
          >
            <Minus className="size-3.5" aria-hidden />
          </button>
          <button
            type="button"
            aria-label={t("Show the whole map")}
            title={t("Show the whole map")}
            onClick={() => placed && setView(fit(placed, size.width, size.height))}
          >
            <Maximize className="size-3.5" aria-hidden />
          </button>
        </div>

        {cardDot && (
          <section className="project-map-card" aria-label={cardDot.label}>
            {(() => {
              const kind = kindLine(cardDot);
              return (
                <div className="kind">
                  <kind.icon className="size-3.5" aria-hidden />
                  {kind.text}
                </div>
              );
            })()}
            <h3>{cardDot.label}</h3>
            {workLine(cardDot) && <p className="sub">{workLine(cardDot)}</p>}
            {ties.length > 0 && (
              <ul>
                {ties.slice(0, 6).map((tie) => (
                  <li key={tie.dot.id}>
                    <button
                      type="button"
                      onClick={() => openDot(tie.dot)}
                      onMouseEnter={() => setHover(tie.dot.id)}
                      onMouseLeave={() => setHover(null)}
                    >
                      {tie.dot.kind === "work" ? (
                        <Quote className="size-3.5" aria-hidden />
                      ) : tie.dot.kind === "file" ? (
                        <Paperclip className="size-3.5" aria-hidden />
                      ) : (
                        <FileText className="size-3.5" aria-hidden />
                      )}
                      <span className="name">{tie.dot.label}</span>
                      <span className="pill">{tieText(tie)}</span>
                    </button>
                  </li>
                ))}
                {ties.length > 6 && (
                  <li className="more">
                    {tn(ties.length - 6, "and {count} more", "and {count} more")}
                  </li>
                )}
              </ul>
            )}
            {(cardDot.kind !== "work" || (cardDot.reference?.binder && binders)) && (
              <div className="acts">
                {cardDot.kind === "page" && (
                  <button type="button" onClick={() => onOpen(cardDot.id)}>
                    <FileText className="size-3.5" aria-hidden />
                    {t("Open note")}
                  </button>
                )}
                {cardDot.kind === "file" && onOpenFile && (
                  <button type="button" onClick={() => onOpenFile(cardDot.id)}>
                    <Paperclip className="size-3.5" aria-hidden />
                    {t("Open file")}
                  </button>
                )}
                {cardDot.reference?.binder && binders && (
                  <button
                    type="button"
                    onClick={() => binders.open(cardDot.reference!.binder!)}
                  >
                    <Library className="size-3.5" aria-hidden />
                    {t("Open in Binder")}
                  </button>
                )}
              </div>
            )}
          </section>
        )}
      </div>

      <aside className="project-map-panel" aria-label={t("Map settings")}>
        <div className="project-map-find">
          <Search className="size-3.5" aria-hidden />
          <input
            type="search"
            value={find}
            placeholder={t("Find a page")}
            aria-label={t("Find a page")}
            onChange={(event) => setFind(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && found[0]) {
                show(found[0].id);
                setFind("");
              }
              if (event.key === "Escape") setFind("");
            }}
          />
        </div>
        {found.length > 0 && (
          <ul className="project-map-found">
            {found.map((dot) => (
              <li key={dot.id}>
                <button
                  type="button"
                  onClick={() => {
                    show(dot.id);
                    setFind("");
                  }}
                >
                  {dot.label}
                </button>
              </li>
            ))}
          </ul>
        )}

        <h3>{t("Show")}</h3>
        {(
          [
            ["works", t("Cited works"), counts.works],
            ["files", t("Attachments"), counts.files],
            ["lonely", t("Pages without links"), counts.lonely],
          ] as const
        ).map(([key, label, count]) => (
          <label key={key} className="project-map-check">
            <input
              type="checkbox"
              checked={settings[key]}
              onChange={(event) => change({ [key]: event.target.checked })}
            />
            <span>{label}</span>
            <span className="n">{count}</span>
          </label>
        ))}

        <h3>{t("Color by")}</h3>
        <Select
          value={colorField ? settings.color : "folder"}
          options={colorOptions}
          onChange={(color) => change({ color })}
          aria-label={t("Color by")}
          className="project-map-select"
        />
        <ul className="project-map-legend">
          {coloring.legend.map((row) => (
            <li key={row.key}>
              <i className={cn(`map-c-${row.color}`, row.ring && "ring")} aria-hidden />
              <span>{row.label}</span>
              <span className="n">{row.count}</span>
            </li>
          ))}
        </ul>

        <h3>{t("Point out")}</h3>
        <Select
          value={asked ? settings.point : ""}
          options={pointOptions}
          onChange={(point) => change({ point })}
          aria-label={t("Point out")}
          className="project-map-select"
        />
        {pointed && (
          <div className="project-map-pointed">
            <p>
              {pointed.length === 0
                ? t("None: nothing to do here.")
                : tn(pointed.length, "{count} found", "{count} found")}
            </p>
            <ul>
              {pointed.map((dot) => (
                <li key={dot.id}>
                  <button
                    type="button"
                    onClick={() => show(dot.id)}
                    onMouseEnter={() => setHover(dot.id)}
                    onMouseLeave={() => setHover(null)}
                  >
                    {dot.label}
                    {colorField && dot.database === colorField.database && (
                      <i className={`map-c-${coloring.of(dot)}`} aria-hidden />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="project-map-hint">
          {t(
            "Bigger dots have more links. Click a dot to open its page; drag to move the map.",
          )}
        </p>
      </aside>
    </div>
  );
}
