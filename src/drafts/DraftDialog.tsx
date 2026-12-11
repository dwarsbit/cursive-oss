import { useEffect, useRef, useState } from "react";
import {
  Image as ImageIcon,
  LayoutPanelTop,
  LoaderCircle,
  Presentation,
  Sparkles,
  Table,
} from "lucide-react";
import { AssistantPlans } from "@scholarkit/assistant";
import {
  BUTTON,
  Dialog,
  messageOf,
  PRIMARY_BUTTON,
  QUIET_BUTTON,
} from "@scholarkit/editor/components/Dialog";
import { Select } from "@scholarkit/editor/components/Select";
import { cn } from "@scholarkit/editor/lib/cn";
import { t } from "@scholarkit/i18n";
import type { SourceInfo } from "@/components/Assistant";
import { Segments } from "@/posters/PosterStage";
import {
  MAX_COLUMNS,
  MIN_COLUMNS,
  POSTER_SIZES,
  type PosterSize,
} from "@/posters/poster";
import { slidesFor, type DraftOptions, type TalkMinutes } from "./draft";
import type { Paper } from "./paper";

/** Figures a draft uses unless the author says otherwise. */
const FIRST_FIGURES = 4;

/**
 * Draft from this paper: a talk or a poster, written by the assistant as
 * a new page next to the paper. The dialog stays open while it drafts,
 * and closes once the new page opens.
 */
export function DraftDialog({
  title,
  paper,
  source,
  onDraft,
  onSettings,
  onClose,
}: {
  /** The paper's title. */
  title: string;
  paper: Paper;
  /** Where the answers come from, and whether one can be asked for now. */
  source: SourceInfo;
  /** Drafts and opens the new page. Rejects with what went wrong. */
  onDraft: (options: DraftOptions, signal: AbortSignal) => Promise<void>;
  onSettings: () => void;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<"talk" | "poster">("talk");
  const [minutes, setMinutes] = useState<TalkMinutes>(15);
  const [audience, setAudience] = useState<"specialists" | "mixed">("specialists");
  const [notes, setNotes] = useState(true);
  const [questions, setQuestions] = useState(true);
  const [size, setSize] = useState<PosterSize>("a0");
  const [landscape, setLandscape] = useState(false);
  const [columns, setColumns] = useState(3);
  const [use, setUse] = useState<string[]>(() =>
    paper.figures.slice(0, FIRST_FIGURES).map((figure) => figure.id),
  );
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);

  const toggle = (id: string, on: boolean) =>
    setUse((before) => (on ? [...before, id] : before.filter((one) => one !== id)));

  const draft = async () => {
    const options: DraftOptions =
      kind === "talk"
        ? { kind, minutes, audience, notes, questions, use }
        : { kind, size, landscape, columns, use };
    const controller = new AbortController();
    running.current = controller;
    setBusy(true);
    setProblem(null);
    try {
      await onDraft(options, controller.signal);
    } catch (error) {
      if (controller.signal.aborted) return;
      setProblem(messageOf(error));
      setBusy(false);
    }
  };
  const cancel = () => {
    running.current?.abort();
    onClose();
  };

  const pieces = [
    ...paper.figures.map((figure) => ({
      id: figure.id,
      icon: ImageIcon,
      name: figure.caption ? `${figure.label} · ${figure.caption}` : figure.label,
      where: t("From {file}", { file: figure.file }),
    })),
    ...paper.tables.map((table) => ({
      id: table.id,
      icon: Table,
      name: table.caption ? `${table.label} · ${table.caption}` : table.label,
      where: table.section
        ? t("A table in {section}", { section: table.section })
        : t("A table"),
    })),
  ];
  const ours = source.usage?.kind === "ours" || source.plus;

  return (
    <Dialog
      title={t("Draft from this paper")}
      onClose={cancel}
      className="draft-dialog"
    >
      <form
        className="mt-3"
        onSubmit={(event) => {
          event.preventDefault();
          void draft();
        }}
      >
        <fieldset disabled={busy} className="flex min-w-0 flex-col gap-3">
          <div
            role="radiogroup"
            aria-label={t("Draft")}
            className="poster-segments draft-kind"
          >
            {(
              [
                { id: "talk", label: t("Talk"), icon: Presentation },
                { id: "poster", label: t("Poster"), icon: LayoutPanelTop },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={kind === id}
                className={cn(kind === id && "on")}
                onClick={() => setKind(id)}
              >
                <Icon className="size-3.5" aria-hidden />
                {label}
              </button>
            ))}
          </div>

          {kind === "talk" ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="mb-1.5 text-xs text-muted-foreground">{t("Length")}</p>
                <Select
                  aria-label={t("Length")}
                  value={String(minutes)}
                  options={([10, 15, 20] as const).map((value) => ({
                    value: String(value),
                    label: t("{minutes} minutes · about {slides} slides", {
                      minutes: value,
                      slides: slidesFor(value),
                    }),
                  }))}
                  onChange={(value) => setMinutes(Number(value) as TalkMinutes)}
                />
              </div>
              <div>
                <p className="mb-1.5 text-xs text-muted-foreground">{t("Audience")}</p>
                <Segments
                  label={t("Audience")}
                  value={audience}
                  options={[
                    { value: "specialists", label: t("Specialists") },
                    { value: "mixed", label: t("Mixed room") },
                  ]}
                  onChange={setAudience}
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="mb-1.5 text-xs text-muted-foreground">{t("Size")}</p>
                <Select
                  aria-label={t("Size")}
                  value={size}
                  options={POSTER_SIZES.map((one) => ({
                    value: one.id,
                    label:
                      one.id === "in36x48"
                        ? one.label
                        : `${one.label} · ${one.width} × ${one.height} mm`,
                  }))}
                  onChange={setSize}
                />
                <div className="mt-1.5">
                  <Segments
                    label={t("Orientation")}
                    value={landscape ? "landscape" : "portrait"}
                    options={[
                      { value: "portrait", label: t("Portrait") },
                      { value: "landscape", label: t("Landscape") },
                    ]}
                    onChange={(value) => setLandscape(value === "landscape")}
                  />
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-xs text-muted-foreground">{t("Columns")}</p>
                <Segments
                  label={t("Columns")}
                  value={columns}
                  options={Array.from(
                    { length: MAX_COLUMNS - MIN_COLUMNS + 1 },
                    (_, i) => ({
                      value: MIN_COLUMNS + i,
                      label: String(MIN_COLUMNS + i),
                    }),
                  )}
                  onChange={setColumns}
                />
              </div>
            </div>
          )}

          {pieces.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs text-muted-foreground">
                {t("Figures and tables to use")}
              </p>
              <ul className="draft-pieces">
                {pieces.map((piece) => (
                  <li key={piece.id}>
                    <label>
                      <input
                        type="checkbox"
                        className="size-3.5 accent-[var(--tint)]"
                        checked={use.includes(piece.id)}
                        onChange={(event) => toggle(piece.id, event.target.checked)}
                      />
                      <piece.icon
                        className="size-4 flex-none text-muted-foreground"
                        aria-hidden
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-[13px]">{piece.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {piece.where}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {kind === "talk" && (
            <div className="flex flex-col gap-1.5">
              <label className="flex items-center gap-2 text-[13px]">
                <input
                  type="checkbox"
                  className="size-3.5 accent-[var(--tint)]"
                  checked={notes}
                  onChange={(event) => setNotes(event.target.checked)}
                />
                {t("Write speaker notes for each slide")}
              </label>
              <label className="flex items-center gap-2 text-[13px]">
                <input
                  type="checkbox"
                  className="size-3.5 accent-[var(--tint)]"
                  checked={questions}
                  onChange={(event) => setQuestions(event.target.checked)}
                />
                {t("End with a slide for questions")}
              </label>
            </div>
          )}

          <p className="text-xs leading-relaxed text-muted-foreground">
            {kind === "talk"
              ? t(
                  "The draft is a new presentation next to {paper}, which doesn’t change. Each slide says which section it comes from.",
                  { paper: title },
                )
              : t(
                  "The draft is a new poster next to {paper}, which doesn’t change. Each section says which part of the paper it comes from.",
                  { paper: title },
                )}
          </p>
        </fieldset>

        {(problem || source.blocked || busy) && (
          <div
            className={cn(
              "mt-3 flex items-start gap-2 text-xs leading-relaxed",
              problem || source.blocked ? "text-destructive" : "text-muted-foreground",
            )}
            role={problem ? "alert" : "status"}
          >
            {busy && !problem && (
              <LoaderCircle
                className="mt-px size-3.5 flex-none animate-spin"
                aria-hidden
              />
            )}
            <span className="min-w-0 flex-1">
              {problem ??
                source.blocked ??
                (kind === "talk"
                  ? t("Drafting the talk… This takes up to a minute.")
                  : t("Drafting the poster… This takes up to a minute."))}
            </span>
          </div>
        )}

        <div className="mt-4 flex items-center gap-2 border-t pt-3">
          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
            {ours
              ? t("With Plus and Pro, from your assistant allowance")
              : t("Uses {model}", { model: source.label })}
          </span>
          <button type="button" className={QUIET_BUTTON} onClick={cancel}>
            {t("Cancel")}
          </button>
          {source.plus ? (
            <AssistantPlans />
          ) : source.blocked ? (
            <button type="button" className={BUTTON} onClick={onSettings}>
              {t("Open settings")}
            </button>
          ) : (
            <button
              type="submit"
              className={cn(PRIMARY_BUTTON, "inline-flex items-center gap-1.5")}
              disabled={busy}
            >
              <Sparkles className="size-3.5" aria-hidden />
              {kind === "talk" ? t("Draft talk") : t("Draft poster")}
            </button>
          )}
        </div>
      </form>
    </Dialog>
  );
}
