import { invoke } from "@tauri-apps/api/core";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CircleCheck,
  FileDown,
  Image as ImageIcon,
  Presentation,
  Printer,
  TriangleAlert,
} from "lucide-react";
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
import { isDesktop } from "@/lib/desktop-store";
import { fileName, type ExportJob, type Sheet } from "@/export/job";
import { savePdf, shrinkImages } from "@/export/pdf";
import { PrintView } from "@/export/PrintView";
import { revealExport, saveExport } from "@/export/save";
import { readableFrom } from "./poster";
import { shortLink, type PosterSite } from "./qr";
import {
  dpiOf,
  LOW_DPI,
  ownSheet,
  pictureSize,
  printSizes,
  smallestOnSheet,
  unitOnSheet,
} from "./print";

/** What a poster goes out as. */
type Output = "print" | "share" | "pptx" | "png";

type Phase = "choose" | "preparing" | "making" | "open" | "saved";

/** An image on the poster: its file, its pixels across, and how wide it is in layout units. */
interface Measured {
  file: string;
  pixels: number;
  units: number;
}

/** The text that is smaller than this on paper is hard to read from a step away. */
const SMALL_POINTS = 18;

const OUTPUTS: Array<{
  id: Output;
  label: string;
  hint: string;
  icon: typeof Printer;
}> = [
  {
    id: "print",
    label: t("PDF for printing"),
    hint: t("Full size, with the typefaces and images as they are"),
    icon: Printer,
  },
  {
    id: "share",
    label: t("PDF to share"),
    hint: t("A small file for email or a conference site"),
    icon: FileDown,
  },
  {
    id: "pptx",
    label: t("PowerPoint"),
    hint: t("One large slide, for print shops that ask for it"),
    icon: Presentation,
  },
  {
    id: "png",
    label: t("Image"),
    hint: t("PNG, for social media or a conference app"),
    icon: ImageIcon,
  },
];

/** The last part of a file's path. */
const baseName = (path: string) => path.split("/").pop() || path;

/**
 * Exports the open poster: a PDF for the print shop at its size or a
 * smaller one, a small PDF to share, one PowerPoint slide or a picture.
 * Before printing it says how big the smallest text comes out and which
 * images will look blurry.
 */
export function PosterExport({
  job,
  site = null,
  onClose,
  onProject,
}: {
  job: ExportJob;
  /** The project's site, which the poster's QR code opens. */
  site?: PosterSite | null;
  onClose: () => void;
  /** Export the whole project instead, in the usual dialog. */
  onProject: () => void;
}) {
  const part = job.parts[0];
  const settings = part?.kind === "poster" ? part.settings : null;
  const sizes = useMemo(() => (settings ? printSizes(settings) : []), [settings]);
  const [output, setOutput] = useState<Output>("print");
  const [sizeId, setSizeId] = useState(sizes[0]?.id ?? "");
  const [phase, setPhase] = useState<Phase>("choose");
  const [printWindow, setPrintWindow] = useState(false);
  const [run, setRun] = useState(0);
  const [images, setImages] = useState<Measured[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const chosen = sizes.find((size) => size.id === sizeId) ?? sizes[0];
  const own = settings ? ownSheet(settings) : null;
  const sheet: Sheet | null =
    output === "print" && chosen
      ? { width: chosen.width, height: chosen.height, margin: [0, 0, 0, 0] }
      : own;
  // PowerPoint and the picture are made from the poster at its layout size.
  const onSheet = output === "print" || output === "share";

  // A print window that says when it closes ends the export.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (phase !== "open") return;
    const done = () => close.current();
    window.addEventListener("afterprint", done);
    return () => window.removeEventListener("afterprint", done);
  }, [phase]);

  if (!settings || !sheet || !own) return null;

  // A test print is checked as the poster prints at full size.
  const points = smallestOnSheet(settings, own);
  const unit = unitOnSheet(settings, own);
  const testPrint = output === "print" && chosen?.id !== sizes[0]?.id;
  const blurry = (images ?? [])
    .map((image) => ({ ...image, dpi: dpiOf(image.pixels, image.units * unit) }))
    .filter((image) => image.pixels > 0 && image.dpi < LOW_DPI);

  const fail = (error: unknown) => {
    setProblem(
      printWindow
        ? t("The print window couldn’t be opened: {error}", { error: messageOf(error) })
        : output === "pptx" || output === "png"
          ? t("Cursive couldn’t make the file: {error}", { error: messageOf(error) })
          : messageOf(error),
    );
    setPhase("choose");
  };

  const start = (toPrintWindow = false) => {
    setProblem(null);
    setPrintWindow(toPrintWindow);
    setPhase("preparing");
    setRun((n) => n + 1);
  };

  const make = async (root: HTMLElement): Promise<string | null> => {
    const name = fileName(job.name);
    if (output === "pptx") {
      const { makePosterPptx } = await import("@/export/pptx");
      const bytes = await makePosterPptx(root, job, own);
      return saveExport({ name, extension: "pptx", bytes });
    }
    if (output === "png") {
      const { makePosterPng } = await import("@/export/picture");
      const bytes = await makePosterPng(root, settings);
      return saveExport({ name, extension: "png", bytes });
    }
    if (output === "share") await shrinkImages(root);
    return savePdf(root, job, sheet);
  };

  const ready = (root: HTMLElement) => {
    if (phase === "choose" && images === null) {
      setImages(
        [...root.querySelectorAll<HTMLImageElement>(".poster-sheet img")].map(
          (img) => ({
            file: baseName(img.dataset.file || img.alt || t("An image")),
            pixels: img.naturalWidth,
            units: img.getBoundingClientRect().width,
          }),
        ),
      );
      return;
    }
    if (phase !== "preparing") return;
    if (printWindow) {
      setPhase("open");
      (isDesktop
        ? invoke<void>("print_window")
        : Promise.resolve().then(() => window.print())
      ).catch(fail);
      return;
    }
    setPhase("making");
    make(root)
      .then((name) => {
        if (name === null) {
          setPhase("choose");
          return;
        }
        setSaved(name);
        setPhase("saved");
      })
      .catch(fail);
  };

  const busy = phase === "preparing" || phase === "making";
  const picture = pictureSize(settings);

  const checks: Array<{ ok: boolean; text: React.ReactNode }> = [];
  if (testPrint) {
    checks.push({
      ok: true,
      text: t("These checks are for the poster at its full size, {size}.", {
        size: sizes[0]?.name ?? "",
      }),
    });
  }
  if (output === "print" || output === "share") {
    checks.push({
      ok: true,
      text: t("All text is text, with its typefaces in the file."),
    });
  }
  if (output === "print") {
    checks.push({
      ok: points >= SMALL_POINTS,
      text:
        points >= SMALL_POINTS
          ? t("Smallest text is {points} pt: readable from about {metres} m.", {
              points,
              metres: readableFrom(points),
            })
          : t(
              "Smallest text is {points} pt: hard to read from more than a step away.",
              {
                points,
              },
            ),
    });
    if (images === null) {
      checks.push({ ok: true, text: t("Checking the images…") });
    } else if (images.length > 0 && blurry.length === 0) {
      checks.push({
        ok: true,
        text: t("Every image is {dpi} dpi or more at full size.", { dpi: LOW_DPI }),
      });
    }
    for (const image of blurry) {
      checks.push({
        ok: false,
        text: t(
          "{file} is {dpi} dpi at full size and will look blurry. Print shops ask for {least} dpi or more.",
          { file: image.file, dpi: image.dpi, least: LOW_DPI },
        ),
      });
    }
  }

  if (part?.kind === "poster" && part.qr) {
    checks.push(
      site?.published
        ? {
            ok: true,
            text: t("The QR code opens this poster on {address}.", {
              address: shortLink(site.url),
            }),
          }
        : {
            ok: false,
            text: t("Publish the project, or the QR code leads nowhere."),
          },
    );
  }

  return (
    <Dialog title={t("Export poster")} onClose={onClose} className="poster-export">
      {phase === "choose" || busy ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy) start();
          }}
        >
          <div className="mt-3 grid grid-cols-[15rem_minmax(0,1fr)] gap-5">
            <div
              role="radiogroup"
              aria-label={t("Format")}
              className="flex flex-col gap-0.5"
            >
              {OUTPUTS.map(({ id, label, hint, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={output === id}
                  disabled={busy}
                  onClick={() => {
                    setOutput(id);
                    setProblem(null);
                  }}
                  className={cn(
                    "flex gap-2.5 rounded-md px-2.5 py-2 text-left",
                    output === id ? "bg-tint-soft" : "hover:bg-muted",
                  )}
                >
                  <Icon
                    className={cn(
                      "mt-0.5 size-4 flex-none",
                      output === id ? "text-tint-foreground" : "text-muted-foreground",
                    )}
                    aria-hidden
                  />
                  <span className="min-w-0">
                    <span
                      className={cn(
                        "block text-[13px] font-medium",
                        output === id && "text-tint-foreground",
                      )}
                    >
                      {label}
                    </span>
                    <span className="block text-xs text-muted-foreground">{hint}</span>
                  </span>
                </button>
              ))}
            </div>

            <div className="min-w-0">
              {output === "print" ? (
                <>
                  <p className="text-xs text-muted-foreground">{t("Size")}</p>
                  <div className="mt-1.5">
                    <Select
                      aria-label={t("Size")}
                      value={chosen?.id ?? ""}
                      options={sizes.map((size) => ({
                        value: size.id,
                        label: size.label,
                      }))}
                      onChange={(id) => setSizeId(id)}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {t("A smaller size scales the whole poster, for a test print.")}
                  </p>
                </>
              ) : (
                <p className="text-[13px] text-muted-foreground">
                  {output === "share"
                    ? t(
                        "The poster at its own size, with its images made smaller, to read on a screen.",
                      )
                    : output === "pptx"
                      ? t(
                          "One slide of {width} × {height} mm, with text you can edit. PowerPoint sets it in Arial, so look it over before you send it.",
                          { width: own.width, height: own.height },
                        )
                      : t("{width} × {height} pixels, on white.", {
                          width: picture.width,
                          height: picture.height,
                        })}
                </p>
              )}

              {checks.length > 0 && (
                <div className="mt-4 border-t pt-3">
                  <p className="text-xs text-muted-foreground">
                    {t("Before you print")}
                  </p>
                  <ul className="mt-1.5 flex flex-col gap-1.5">
                    {checks.map((check, index) => (
                      <li key={index} className="flex gap-2 text-[13px] leading-snug">
                        {check.ok ? (
                          <CircleCheck
                            className="mt-px size-4 flex-none text-success"
                            aria-hidden
                          />
                        ) : (
                          <TriangleAlert
                            className="mt-px size-4 flex-none text-warning"
                            aria-hidden
                          />
                        )}
                        <span className="min-w-0">{check.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          <p
            className={cn(
              "mt-4 min-h-4 text-xs",
              problem ? "text-destructive" : "text-muted-foreground",
            )}
            role={problem ? "alert" : "status"}
          >
            {problem ??
              (phase === "preparing"
                ? t("Preparing the poster…")
                : phase === "making"
                  ? t("Making the file…")
                  : `${fileName(job.name)}.${output === "print" || output === "share" ? "pdf" : output}`)}
          </p>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              className={QUIET_BUTTON}
              disabled={busy}
              onClick={onProject}
            >
              {t("Export the whole project…")}
            </button>
            <span className="flex-1" />
            <button type="button" className={QUIET_BUTTON} onClick={onClose}>
              {t("Cancel")}
            </button>
            {output === "print" && (
              <button
                type="button"
                className={BUTTON}
                disabled={busy}
                title={t("Print on paper, or save from the print window")}
                onClick={() => start(true)}
              >
                {t("Print…")}
              </button>
            )}
            <button type="submit" className={PRIMARY_BUTTON} disabled={busy}>
              {isDesktop ? t("Save…") : t("Download")}
            </button>
          </div>
        </form>
      ) : phase === "open" ? (
        <>
          <p className="mt-3 text-[13px] text-muted-foreground" role="status">
            {t("Print the pages in the print window, or choose “Save as PDF” there.")}
          </p>
          <div className="mt-4 flex justify-end">
            <button type="button" className={BUTTON} onClick={onClose}>
              {t("Done")}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-3 text-[13px]" role="status">
            {isDesktop
              ? t("Saved {file}.", { file: saved ?? "" })
              : t("Downloaded {file}.", { file: saved ?? "" })}
          </p>
          {problem && (
            <p className="mt-2 text-xs text-destructive" role="alert">
              {problem}
            </p>
          )}
          <div className="mt-4 flex justify-end gap-2">
            {isDesktop && (
              <button
                type="button"
                className={QUIET_BUTTON}
                onClick={() =>
                  revealExport().catch((error: unknown) => setProblem(messageOf(error)))
                }
              >
                {t("Show in folder")}
              </button>
            )}
            <button type="button" className={BUTTON} onClick={onClose}>
              {t("Done")}
            </button>
          </div>
        </>
      )}
      <PrintView
        key={run}
        job={job}
        sheet={phase !== "choose" && onSheet ? sheet : undefined}
        pageStyle={
          phase !== "choose" && onSheet
            ? `@page { size: ${sheet.width}mm ${sheet.height}mm; margin: 0; }`
            : undefined
        }
        onReady={ready}
      />
    </Dialog>
  );
}
