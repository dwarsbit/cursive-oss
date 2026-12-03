import { useEffect, useMemo, useRef, useState } from "react";
import { Waypoints, X } from "lucide-react";
import { t, tn } from "@scholarkit/i18n";
import { cn } from "@scholarkit/editor/lib/cn";
import { Segmented, Switch } from "@scholarkit/settings";
import { neighbourhood, type Graph, type Role } from "@scholarkit/editor/lib/graph";
import { layoutGraph, placeLabels } from "@scholarkit/editor/lib/graph-layout";

/** The color of a dot by its tie to the page in the middle. */
const ROLE_CLASS: Record<Role, string> = {
  center: "map-center",
  "links-to": "map-links-to",
  "linked-from": "map-linked-from",
  cites: "map-cites",
  further: "map-further",
};

const HEIGHT = 440;

/**
 * A small map next to a page: the pages it links to, the pages that
 * link to it and the works it cites, one or two steps out.
 */
export function PageMap({
  graph,
  pagesOnly,
  path,
  onOpen,
  onClose,
}: {
  /** The project's map, with the works it cites. */
  graph: Graph;
  /** The same map without works that have no page of their own. */
  pagesOnly: Graph;
  path: string;
  onOpen: (path: string) => void;
  onClose: () => void;
}) {
  const [steps, setSteps] = useState(1);
  const [works, setWorks] = useState(true);
  const [hover, setHover] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(360);
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(200, Math.round(entry.contentRect.width))),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const near = useMemo(
    () => neighbourhood(works ? graph : pagesOnly, path, steps),
    [graph, pagesOnly, works, path, steps],
  );
  const placed = useMemo(
    () => layoutGraph(near, { width, height: HEIGHT, center: path }),
    [near, width, path],
  );
  const lit = useMemo(() => {
    if (!hover) return null;
    const set = new Set([hover]);
    for (const line of near.lines) {
      if (line.from === hover) set.add(line.to);
      if (line.to === hover) set.add(line.from);
    }
    return set;
  }, [hover, near]);
  const labels = useMemo(
    () =>
      placeLabels(
        near.dots.map((dot) => ({
          id: dot.id,
          text: dot.label,
          size: dot.id === path || dot.id === hover ? 12.5 : 11.5,
        })),
        placed,
        { width, height: HEIGHT },
        new Set([path, ...(hover ? [hover] : [])]),
      ),
    [near, placed, width, path, hover],
  );

  const count = (role: Role) =>
    Object.values(near.roles).filter((r) => r === role).length;
  const linkedFrom = count("linked-from");
  const linksTo = count("links-to");
  const cites = count("cites");
  const alone = near.dots.length <= 1;

  return (
    <aside className="page-map" aria-label={t("Map of this page")}>
      <div className="page-map-head">
        <Waypoints className="size-3.5 text-muted-foreground" aria-hidden />
        <h2>{t("Map of this page")}</h2>
        <Segmented
          label={t("How far")}
          value={String(steps) as "1" | "2"}
          options={[
            { value: "1", label: tn(1, "{count} step", "{count} steps") },
            { value: "2", label: tn(2, "{count} step", "{count} steps") },
          ]}
          onChange={(value) => setSteps(Number(value))}
        />
        <button
          type="button"
          className="page-map-close"
          aria-label={t("Close the map")}
          title={t("Close the map")}
          onClick={onClose}
        >
          <X className="size-3.5" aria-hidden />
        </button>
      </div>

      <div ref={box} className="page-map-canvas" style={{ height: HEIGHT }}>
        {alone ? (
          <p className="page-map-empty">
            {t("Nothing links here yet. Type [[ to link a page, or @ to cite a work.")}
          </p>
        ) : (
          <svg
            width={width}
            height={HEIGHT}
            role="list"
            aria-label={t("Pages and works")}
          >
            {near.lines.map((line) => {
              const a = placed.get(line.from);
              const b = placed.get(line.to);
              if (!a || !b) return null;
              const hot = hover !== null && (line.from === hover || line.to === hover);
              return (
                <line
                  key={`${line.from}\n${line.to}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  className={cn("map-line", hot && "hot", lit && !hot && "faded")}
                />
              );
            })}
            {near.dots.map((dot) => {
              const at = placed.get(dot.id);
              if (!at) return null;
              const label = labels.get(dot.id);
              const page = dot.kind === "page";
              const role = near.roles[dot.id] ?? "further";
              const name = page
                ? dot.label
                : `${dot.label} (${t("cited, no note yet")})`;
              return (
                <g
                  key={dot.id}
                  role="listitem"
                  className={cn(
                    "map-dot",
                    ROLE_CLASS[role],
                    !page && "work",
                    lit && !lit.has(dot.id) && "faded",
                  )}
                  tabIndex={page && dot.id !== path ? 0 : -1}
                  aria-label={name}
                  onPointerEnter={() => setHover(dot.id)}
                  onPointerLeave={() => setHover(null)}
                  onFocus={() => setHover(dot.id)}
                  onBlur={() => setHover(null)}
                  onClick={() => page && dot.id !== path && onOpen(dot.id)}
                  onKeyDown={(event) => {
                    if ((event.key === "Enter" || event.key === " ") && page) {
                      event.preventDefault();
                      onOpen(dot.id);
                    }
                  }}
                >
                  <title>{name}</title>
                  {dot.id === path && (
                    <circle cx={at.x} cy={at.y} r={at.r + 5} className="map-ring" />
                  )}
                  <circle cx={at.x} cy={at.y} r={page ? at.r : at.r - 1.2} />
                  {label && (
                    <text
                      x={label.x}
                      y={label.y}
                      textAnchor={label.anchor}
                      className={cn((dot.id === path || dot.id === hover) && "strong")}
                    >
                      {dot.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        )}
      </div>

      <dl className="page-map-legend">
        <div>
          <dt>
            <i className="map-linked-from" aria-hidden />
            {t("Linked from")}
          </dt>
          <dd>{tn(linkedFrom, "{count} page", "{count} pages")}</dd>
        </div>
        <div>
          <dt>
            <i className="map-links-to" aria-hidden />
            {t("Links to")}
          </dt>
          <dd>{tn(linksTo, "{count} page", "{count} pages")}</dd>
        </div>
        <div>
          <dt>
            <i className="map-cites" aria-hidden />
            {t("Cites")}
          </dt>
          <dd>{tn(cites, "{count} work", "{count} works")}</dd>
        </div>
      </dl>
      <div className="page-map-switch">
        <Switch checked={works} onChange={setWorks} label={t("Show cited works")} />
        <span aria-hidden>{t("Show cited works")}</span>
      </div>
    </aside>
  );
}
