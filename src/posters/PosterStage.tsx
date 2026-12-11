import type { Editor as TiptapEditor } from "@tiptap/core";
import { LayoutPanelTop, Minus, Plus, TriangleAlert } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Editor } from "@scholarkit/editor/components/Editor";
import { Select } from "@scholarkit/editor/components/Select";
import { cn } from "@scholarkit/editor/lib/cn";
import { tidyMarkdown, type Page } from "@scholarkit/editor/lib/page-file";
import { t } from "@scholarkit/i18n";
import { PosterMarks } from "@/drafts/DraftBanner";
import { PosterQr, posterLink, shortLink, type PosterSite } from "./qr";
import {
  MAX_COLUMNS,
  MIN_COLUMNS,
  POSTER_COLORS,
  POSTER_SIZES,
  posterLayout,
  posterSheet,
  readableFrom,
  readColumns,
  readPosterSettings,
  smallestPoints,
  withColumnCount,
  writeColumns,
  writePosterSettings,
  type PosterSettings,
} from "./poster";

const TOOL =
  "inline-flex h-7 items-center gap-1.5 rounded-md border bg-background px-2.5 text-xs font-medium hover:bg-muted";

/** How the canvas shows the sheet: the whole poster, or at a share of its layout size. */
const ZOOMS = ["fit", "50", "75", "100", "150"] as const;
type Zoom = (typeof ZOOMS)[number];

/** A line of the header the author types on the poster itself. */
function HeaderLine({
  value,
  placeholder,
  className,
  label,
  onChange,
  onDone,
  autoFocus,
}: {
  value: string;
  placeholder: string;
  className: string;
  label: string;
  onChange: (value: string) => void;
  /** The author leaves the line. */
  onDone?: () => void;
  autoFocus?: boolean;
}) {
  const element = useRef<HTMLDivElement>(null);
  // The text is set once; after that it lives in the element, as in any editor.
  useLayoutEffect(() => {
    if (element.current) element.current.textContent = value;
    if (autoFocus) element.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div
      ref={element}
      role="textbox"
      aria-label={label}
      tabIndex={0}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      data-placeholder={placeholder}
      className={className}
      onInput={(event) => onChange(event.currentTarget.textContent ?? "")}
      onBlur={onDone}
      onKeyDown={(event) => {
        // A header line is one line: Enter goes on to the poster.
        if (event.key === "Enter") event.preventDefault();
      }}
    />
  );
}

/** A choice of a few options side by side. */
export function Segments<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="poster-segments">
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          className={cn(option.value === value && "on")}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/**
 * The poster being worked on: the sheet on a canvas, laid out at its
 * own size and scaled, with its settings beside it. Each column is an
 * editor of its own; the header is typed on the sheet.
 */
export function PosterStage({
  page,
  opened,
  update,
  onTitleDone,
  path,
  site = null,
  draft = null,
}: {
  page: Page;
  /** Counts the times the page was opened or changed elsewhere: the editors start again. */
  opened: number;
  update: (change: (current: Page) => Page) => void;
  /** The title was typed: the page's file takes its name. */
  onTitleDone?: () => void;
  /** The page's file in the project, which the QR code's address names. */
  path: string;
  /** The project's site, for the QR code; null where there is none. */
  site?: PosterSite | null;
  /** The paper's title and the sections' sources, while the poster is a draft from it. */
  draft?: { paper: string; sources: Map<string, string> } | null;
}) {
  const settings = readPosterSettings(page.properties);
  const link = site && settings.qr ? posterLink(site, path) : null;
  const columns = readColumns(page.markdown);
  const layout = posterLayout(settings);
  const sheet = posterSheet(settings);
  const accent = POSTER_COLORS.find((color) => color.id === settings.color)!.color;

  // Goes up when the columns change other than by typing in them: their editors start again.
  const [stamp, setStamp] = useState(0);
  const key = `${opened}:${stamp}`;
  // Each column's editor, for work on its blocks from outside.
  const [editors] = useState(() => new Map<number, { current: TiptapEditor | null }>());
  const refFor = (index: number) => {
    let ref = editors.get(index);
    if (!ref) {
      ref = { current: null };
      editors.set(index, ref);
    }
    return ref;
  };

  const setSettings = (change: Partial<PosterSettings>) =>
    update((current) => ({
      ...current,
      properties: writePosterSettings(current.properties, {
        ...readPosterSettings(current.properties),
        ...change,
      }),
    }));
  const writeAll = (next: string[]) => {
    update((current) => ({ ...current, markdown: writeColumns(next) }));
    setStamp((n) => n + 1);
  };
  const edit = (index: number, markdown: string) => {
    const parts = readColumns(markdown);
    // A divider was typed: the column becomes two.
    if (parts.length > 1) {
      writeAll([...columns.slice(0, index), ...parts, ...columns.slice(index + 1)]);
      return;
    }
    update((current) => {
      const now = readColumns(current.markdown);
      if ((now[index] ?? "") === markdown.trim()) return current;
      now[index] = markdown;
      return { ...current, markdown: writeColumns(now) };
    });
  };

  /** Moves a column's last block to the start of the next column. */
  const moveLastBlock = (index: number) => {
    const editor = editors.get(index)?.current;
    const blocks = editor?.getJSON().content ?? [];
    if (!editor?.markdown || blocks.length < 2 || index + 1 >= columns.length) return;
    const serialize = (content: typeof blocks) =>
      tidyMarkdown(editor.markdown!.serialize({ type: "doc", content }));
    const kept = serialize(blocks.slice(0, -1));
    const moved = serialize(blocks.slice(-1));
    const next = [...columns];
    next[index] = kept;
    next[index + 1] = [moved, next[index + 1]]
      .filter((part) => part.trim())
      .join("\n\n");
    writeAll(next);
  };

  // ---------- Scale: the sheet fits the canvas, or is shown at a chosen size ----------
  const canvas = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<Zoom>("fit");
  const [fit, setFit] = useState(0.5);
  useLayoutEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const measure = () => {
      const room = {
        width: element.clientWidth - 64,
        height: element.clientHeight - 88,
      };
      setFit(
        Math.max(0.1, Math.min(room.width / layout.width, room.height / layout.height)),
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [layout.width, layout.height]);
  const scale = zoom === "fit" ? fit : Number(zoom) / 100;
  const stepZoom = (by: 1 | -1) => {
    const steps = ZOOMS.filter((one) => one !== "fit").map(Number);
    const now = Math.round(scale * 100);
    const next =
      by > 0
        ? steps.find((step) => step > now)
        : [...steps].reverse().find((s) => s < now);
    if (next) setZoom(String(next) as Zoom);
  };

  // ---------- Fit: which columns run past the bottom of the sheet ----------
  const columnsRoot = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState<number[]>([]);
  useEffect(() => {
    const element = columnsRoot.current;
    if (!element) return;
    let frameId = 0;
    const measure = () => {
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(() => {
        const found: number[] = [];
        element.querySelectorAll<HTMLElement>(".poster-column").forEach((column, i) => {
          const doc = column.querySelector<HTMLElement>(".doc");
          if (doc && doc.scrollHeight > column.clientHeight + 1) found.push(i);
        });
        setOver((before) => (before.join() === found.join() ? before : found));
      });
    };
    measure();
    const mutations = new MutationObserver(measure);
    mutations.observe(element, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    });
    void document.fonts?.ready.then(measure);
    return () => {
      cancelAnimationFrame(frameId);
      mutations.disconnect();
    };
  }, [key, settings.small, settings.size, settings.landscape, columns.length]);

  const points = smallestPoints(settings);
  const first = over[0];
  const empty = !page.title.trim();

  return (
    <div className="poster-stage">
      <div className="poster-canvas">
        <div className="poster-canvas-bar">
          <button
            type="button"
            className={TOOL}
            aria-label={t("Zoom out")}
            title={t("Zoom out")}
            onClick={() => stepZoom(-1)}
          >
            <Minus className="size-3.5" aria-hidden />
          </button>
          <button
            type="button"
            className={cn(TOOL, "min-w-24 justify-center tabular-nums")}
            aria-pressed={zoom === "fit"}
            title={t("Show the whole poster")}
            onClick={() => setZoom("fit")}
          >
            {zoom === "fit"
              ? t("Fit · {percent}%", { percent: Math.round(scale * 100) })
              : `${Math.round(scale * 100)}%`}
          </button>
          <button
            type="button"
            className={TOOL}
            aria-label={t("Zoom in")}
            title={t("Zoom in")}
            onClick={() => stepZoom(1)}
          >
            <Plus className="size-3.5" aria-hidden />
          </button>
        </div>
        <div ref={canvas} className="poster-scroll">
          <div
            className="poster-fit"
            style={{ width: layout.width * scale, height: layout.height * scale }}
          >
            <div
              ref={sheetRef}
              className={cn("poster-sheet", settings.small && "poster-small")}
              style={
                {
                  width: layout.width,
                  height: layout.height,
                  transform: `scale(${scale})`,
                  "--poster-accent": accent,
                } as React.CSSProperties
              }
            >
              <header className="poster-head" key={`head:${opened}`}>
                <div className="poster-head-text">
                  <HeaderLine
                    className="poster-title"
                    label={t("Poster title")}
                    placeholder={t("Title of the poster")}
                    value={page.title}
                    autoFocus={empty}
                    onChange={(title) => update((current) => ({ ...current, title }))}
                    onDone={onTitleDone}
                  />
                  <HeaderLine
                    className="poster-authors"
                    label={t("Authors")}
                    placeholder={t("Authors")}
                    value={settings.authors}
                    onChange={(authors) => setSettings({ authors })}
                  />
                  <div className="poster-where">
                    <HeaderLine
                      className="poster-affiliation"
                      label={t("Affiliation")}
                      placeholder={t("Affiliation")}
                      value={settings.affiliation}
                      onChange={(affiliation) => setSettings({ affiliation })}
                    />
                    <HeaderLine
                      className="poster-event"
                      label={t("Conference")}
                      placeholder={t("Conference, place and date")}
                      value={settings.event}
                      onChange={(event) => setSettings({ event })}
                    />
                  </div>
                </div>
                {link && <PosterQr link={link} />}
              </header>
              <div ref={columnsRoot} className="poster-columns">
                {columns.map((column, index) => (
                  <div
                    key={`${key}:${index}`}
                    className={cn(
                      "poster-column",
                      over.includes(index) && "poster-column-over",
                    )}
                    aria-label={t("Column {number}", { number: index + 1 })}
                  >
                    <Editor
                      markdown={column}
                      onChange={(change) => edit(index, change.markdown)}
                      editorRef={refFor(index)}
                      inSlide
                    />
                  </div>
                ))}
              </div>
              {draft && draft.sources.size > 0 && (
                <PosterMarks
                  sheet={sheetRef}
                  sources={draft.sources}
                  paper={draft.paper}
                  stamp={`${key}:${scale}:${columns.length}`}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      <aside className="poster-panel" aria-label={t("Poster")}>
        <h2 className="poster-panel-title">
          <LayoutPanelTop className="size-4" aria-hidden />
          {t("Poster")}
        </h2>

        <div className="poster-field">{t("Size")}</div>
        <Select
          aria-label={t("Size")}
          value={settings.size}
          options={POSTER_SIZES.map((size) => ({
            value: size.id,
            label:
              size.id === "in36x48"
                ? size.label
                : `${size.label} · ${size.width} × ${size.height} mm`,
          }))}
          onChange={(size) => setSettings({ size })}
        />
        <div className="mt-1.5">
          <Segments
            label={t("Orientation")}
            value={settings.landscape ? "landscape" : "portrait"}
            options={[
              { value: "portrait", label: t("Portrait") },
              { value: "landscape", label: t("Landscape") },
            ]}
            onChange={(value) => setSettings({ landscape: value === "landscape" })}
          />
        </div>

        <div className="poster-field">{t("Columns")}</div>
        <Segments
          label={t("Columns")}
          value={columns.length}
          options={Array.from({ length: MAX_COLUMNS - MIN_COLUMNS + 1 }, (_, i) => ({
            value: MIN_COLUMNS + i,
            label: String(MIN_COLUMNS + i),
          }))}
          onChange={(count) => writeAll(withColumnCount(columns, count))}
        />

        <div className="poster-field">{t("Color")}</div>
        <div role="radiogroup" aria-label={t("Color")} className="poster-swatches">
          {POSTER_COLORS.map((color) => (
            <button
              key={color.id}
              type="button"
              role="radio"
              aria-checked={color.id === settings.color}
              aria-label={color.label}
              title={color.label}
              className={cn(color.id === settings.color && "on")}
              style={{ background: color.color }}
              onClick={() => setSettings({ color: color.id })}
            />
          ))}
        </div>

        <div className="poster-field">{t("Text size")}</div>
        <p className="text-[13px] leading-snug">
          {t("Smallest text {points} pt: readable from about {metres} m.", {
            points,
            metres: readableFrom(points),
          })}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("{size}, {width} × {height} mm.", {
            size: POSTER_SIZES.find((size) => size.id === settings.size)!.label,
            width: Math.round(sheet.width),
            height: Math.round(sheet.height),
          })}
        </p>
        <div className="mt-2">
          <button
            type="button"
            className={TOOL}
            onClick={() => setSettings({ small: !settings.small })}
          >
            {settings.small ? t("Normal text") : t("Smaller text")}
          </button>
        </div>

        {site && (
          <>
            <div className="poster-field">{t("QR code")}</div>
            <label className="flex items-center gap-2 text-[13px]">
              <input
                type="checkbox"
                className="size-3.5 accent-[var(--tint)]"
                checked={settings.qr}
                onChange={(event) => setSettings({ qr: event.target.checked })}
              />
              {t("Show a QR code")}
            </label>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {site.published
                ? t("It opens this poster on your site, {address}.", {
                    address: shortLink(site.url),
                  })
                : t(
                    "It opens this poster on your site. Publish the project to make the link work.",
                  )}
            </p>
          </>
        )}

        {first !== undefined && (
          <div className="poster-warn" role="status">
            <b>
              <TriangleAlert className="size-3.5" aria-hidden />
              {t("Column {number} doesn’t fit", { number: first + 1 })}
            </b>
            {t("It runs past the bottom of the poster.")}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {!settings.small && (
                <button
                  type="button"
                  className={TOOL}
                  onClick={() => setSettings({ small: true })}
                >
                  {t("Smaller text")}
                </button>
              )}
              {first + 1 < columns.length ? (
                <button
                  type="button"
                  className={TOOL}
                  onClick={() => moveLastBlock(first)}
                >
                  {t("Move last block to column {number}", { number: first + 2 })}
                </button>
              ) : (
                columns.length < MAX_COLUMNS && (
                  <button
                    type="button"
                    className={TOOL}
                    onClick={() =>
                      writeAll(withColumnCount(columns, columns.length + 1))
                    }
                  >
                    {t("Add a column")}
                  </button>
                )
              )}
            </div>
          </div>
        )}
        <p className="mt-auto pt-4 text-xs leading-relaxed text-muted-foreground">
          {t("A heading 2 starts a section. A divider (‑‑‑) starts the next column.")}
        </p>
      </aside>
    </div>
  );
}
