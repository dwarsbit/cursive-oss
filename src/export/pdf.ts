import { invoke } from "@tauri-apps/api/core";
import { isDesktop } from "@/lib/desktop-store";
import { makeHtml } from "./html";
import { fileName, sheetRule, type ExportJob, type Sheet } from "./job";
import { saveExport } from "./save";
import { failedMessage } from "@scholarkit/editor/lib/account";
import { t } from "@scholarkit/i18n";

/**
 * A PDF saved with no print window. The desktop app's own webview prints
 * the pages to the file the reader picks. In the browser the server prints
 * them: the pages go to it as one HTML file, as the HTML export makes it,
 * and the PDF comes back as a download.
 */

/**
 * WebKit (macOS, Linux) lays pages out within the margins the printing
 * gives it and ignores those a page sets. Chromium (Windows, the server)
 * uses the page's own, so the page carries them there too.
 */
export const marginsInCss = () =>
  !isDesktop ||
  (typeof navigator !== "undefined" && /Windows/.test(navigator.userAgent));

/** The page rule the pages are drawn with for a PDF on this sheet. */
export const pdfPageStyle = (sheet: Sheet) => sheetRule(sheet, marginsInCss());

/** What the server's answer means for the reader. */
async function problemOf(response: Response): Promise<string> {
  let message = "";
  try {
    const body = (await response.json()) as { message?: string };
    message = typeof body.message === "string" ? body.message : "";
  } catch {
    // Not the API's JSON: a proxy's error page, for one.
  }
  if (response.status === 401)
    return t(
      "Sign in to save a PDF here, or choose Print… and save it from the print window.",
    );
  if (response.status === 404)
    return t(
      "This server doesn’t make PDFs. Choose Print… and save it from the print window.",
    );
  return message || failedMessage(response.status);
}

/** Saves the export as a PDF. Gives the saved file's name, or null when the reader cancels. */
export async function savePdf(
  root: HTMLElement,
  job: ExportJob,
  sheet: Sheet,
): Promise<string | null> {
  const name = fileName(job.name);
  if (isDesktop) return invoke<string | null>("export_pdf", { name, sheet });
  const html = await makeHtml(root, job, sheetRule(sheet, true));
  let response: Response;
  try {
    response = await fetch("/api/pdf", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "text/html; charset=utf-8" },
      body: html,
    });
  } catch {
    throw new Error(t("The server can’t be reached. Check your connection."));
  }
  if (!response.ok) throw new Error(await problemOf(response));
  const bytes = new Uint8Array(await response.arrayBuffer());
  return saveExport({ name, extension: "pdf", bytes });
}

/** The long side of an image in a PDF to share, in pixels. */
const SHARE_SIDE = 1600;

/**
 * Makes the export's large images smaller, for a PDF to send around: at
 * most SHARE_SIDE pixels on their long side. Drawings stay as they are,
 * and so does an image this browser won't let a page read.
 */
export async function shrinkImages(root: HTMLElement, longest = SHARE_SIDE) {
  for (const img of root.querySelectorAll("img")) {
    const { naturalWidth: width, naturalHeight: height } = img;
    if (!width || !height || Math.max(width, height) <= longest) continue;
    const src = img.currentSrc || img.src;
    if (/^data:image\/svg|\.svg(?:$|[?#])/i.test(src)) continue;
    const scale = longest / Math.max(width, height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext("2d");
    if (!context) continue;
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    // Images that may be see-through stay PNG; photos become JPEG.
    const clear = /^data:image\/(?:png|gif|webp)|\.(?:png|gif|webp)(?:$|[?#])/i.test(
      img.dataset.file || src,
    );
    try {
      img.src = clear
        ? canvas.toDataURL("image/png")
        : canvas.toDataURL("image/jpeg", 0.85);
      await img.decode().catch(() => {});
    } catch {
      // An image from elsewhere can't be read back: it stays at its size.
    }
  }
}
